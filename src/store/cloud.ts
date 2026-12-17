/**
 * Optional account. The browser stays the source of truth and the game never waits for the
 * network: changes are saved locally first, then copied to the player's row in the cloud.
 */
import type { SupabaseClient } from '@supabase/supabase-js'
import { create } from 'zustand'
import { getT } from '../i18n/useT'
import { canonical, guestBase, mergeSaves } from '../utils/mergeSaves'
import { writesPaused } from './storage'
import { googleSignInUrl, sha256, takeGoogleReply, type GoogleReply } from '../utils/googleSignIn'
import { freshHud, HUD_VERSION, hudData, migrateHud, useHudStore, type HudData } from './useHudStore'
import { useUiStore } from './useUiStore'

const URL_ = import.meta.env.VITE_SUPABASE_URL as string | undefined
const KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined
const GOOGLE_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined

export const SESSION_KEY = 'hud-session'
const LINK_KEY = 'hud-cloud'
const ATTEMPT_KEY = 'hud-sign-in'
const stashKey = (owner: string) => `hud-unsaved-${owner}`

const SAVE_DELAY = 1200
const RETRY_DELAY = 30_000

export interface Account {
  id: string
  email: string
}

interface CloudState {
  /** False when the app was built without a cloud project. */
  available: boolean
  account: Account | null
  /** `outdated`: the save was written by a newer version of the app than this tab. */
  status: 'saving' | 'saved' | 'offline' | 'outdated'
}

export const useCloud = create<CloudState>()(() => ({
  available: Boolean(URL_ && KEY && GOOGLE_ID),
  account: null,
  status: 'saving',
}))

/** Ties the data in this browser to an account, as of the last save both agreed on. */
interface Link {
  owner: string
  revision: number
  base: HudData
}

function read<T>(key: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null') as T | null
  } catch {
    return null
  }
}

const write = (key: string, value: unknown) => {
  if (value === null) localStorage.removeItem(key)
  else localStorage.setItem(key, JSON.stringify(value))
}

// The client is a big download, so players without an account never fetch it.
let client: Promise<SupabaseClient> | undefined
const connect = () =>
  (client ??= import('@supabase/supabase-js').then(({ createClient }) =>
    createClient(URL_!, KEY!, { auth: { detectSessionInUrl: false, storageKey: SESSION_KEY } }),
  ))

const toast = (text: string, tone: 'info' | 'alert' = 'info') =>
  useUiStore.getState().toast({ tone, text })

let timer: ReturnType<typeof setTimeout> | undefined
/** Set while data arrives from the cloud, so it isn't mistaken for something the player did. */
let applying = false
let knownRevision: number | undefined

function apply(change: () => void) {
  applying = true
  try {
    change()
  } finally {
    applying = false
  }
}

function setLink(link: Link | null) {
  write(LINK_KEY, link)
  knownRevision = link?.revision
}

function schedule(delay: number) {
  clearTimeout(timer)
  timer = setTimeout(() => void sync(), delay)
}

/** Makes sure the data on screen belongs to this account, setting aside someone else's. */
function claim(owner: string): Link | null {
  const link = read<Link>(LINK_KEY)
  if (!link || link.owner === owner) return link
  const data = hudData()
  if (canonical(data) !== canonical(link.base)) write(stashKey(link.owner), { link, data })
  const mine = read<{ link: Link; data: HudData }>(stashKey(owner))
  setLink(mine?.link ?? null)
  apply(() => useHudStore.getState().replaceAll(mine?.data ?? freshHud()))
  write(stashKey(owner), null)
  return mine?.link ?? null
}

type Outcome = CloudState['status'] | 'stopped'

async function exchange(owner: string): Promise<Outcome> {
  const db = await connect()
  const stopped = () => writesPaused() || useCloud.getState().account?.id !== owner

  for (let attempt = 0; attempt < 4; attempt++) {
    const found = await db
      .from('saves')
      .select('version, revision, data')
      .eq('user_id', owner)
      .maybeSingle<{ version: number; revision: number; data: unknown }>()
    if (stopped()) return 'stopped'
    if (found.error) return 'offline'
    const row = found.data
    if (row && row.version > HUD_VERSION) return 'outdated'

    // Another tab may have synced: start from what it left in the browser.
    if (read<Link>(LINK_KEY)?.revision !== knownRevision) {
      apply(() => void useHudStore.persist.rehydrate())
    }
    let link = claim(owner)
    if (!row) link = null
    if (row && row.revision !== link?.revision) {
      const remote = migrateHud(row.data, row.version)
      const local = hudData()
      const merged = mergeSaves(link?.base ?? guestBase(local), local, remote)
      apply(() => useHudStore.getState().replaceAll(merged))
      link = { owner, revision: row.revision, base: remote }
    }
    if (link) setLink(link)

    const data = hudData()
    if (link && canonical(data) === canonical(link.base)) return 'saved'

    const revision = (row?.revision ?? 0) + 1
    const save = { version: HUD_VERSION, revision, data, updated_at: new Date().toISOString() }
    const saved = row
      ? await db
          .from('saves')
          .update(save)
          .eq('user_id', owner)
          .eq('revision', row.revision)
          .select('revision')
      : await db.from('saves').insert(save).select('revision')
    // Another device saved between the read and the write: take its changes and try again.
    if (saved.error ? saved.error.code === '23505' : !saved.data.length) continue
    if (saved.error) return 'offline'
    if (useCloud.getState().account?.id !== owner) return 'stopped'
    setLink({ owner, revision, base: data })
    if (stopped()) return 'stopped'
    return canonical(hudData()) === canonical(data) ? 'saved' : 'saving'
  }
  return 'offline'
}

/** Brings this browser and the cloud to the same state. One tab at a time. */
async function sync() {
  clearTimeout(timer)
  const { account } = useCloud.getState()
  if (!account || writesPaused()) return
  const run = () => exchange(account.id).catch((): Outcome => 'offline')
  const status = navigator.locks ? await navigator.locks.request('hud-sync', run) : await run()
  if (status === 'stopped' || !useCloud.getState().account) return
  useCloud.setState({ status })
  if (status === 'saving') schedule(SAVE_DELAY)
  if (status === 'offline') schedule(RETRY_DELAY)
}

export async function signIn() {
  // Asks first: otherwise a paused project or a disabled provider leaves the player on an error page.
  const ready = await fetch(`${URL_}/auth/v1/settings`, { headers: { apikey: KEY! } })
    .then((r) => r.json())
    .then((s: { external?: { google?: boolean } }) => s.external?.google)
    .catch(() => false)
  if (!ready) return toast(getT().account.unavailable, 'alert')
  // Goes straight to Google and back, so its screen names this site instead of the database's address.
  const attempt = { state: crypto.randomUUID(), nonce: crypto.randomUUID() }
  sessionStorage.setItem(ATTEMPT_KEY, JSON.stringify(attempt))
  location.assign(
    googleSignInUrl(GOOGLE_ID!, `${location.origin}/`, attempt.state, await sha256(attempt.nonce)),
  )
}

/** Trades Google's signed reply for a session. Only a reply to this tab's own request counts. */
async function finishSignIn(db: SupabaseClient, reply: GoogleReply) {
  const attempt = JSON.parse(sessionStorage.getItem(ATTEMPT_KEY) ?? 'null') as {
    state: string
    nonce: string
  } | null
  sessionStorage.removeItem(ATTEMPT_KEY)
  if (!attempt || reply.state !== attempt.state) return toast(getT().account.cancelled, 'alert')
  const { error } = await db.auth.signInWithIdToken({
    provider: 'google',
    token: reply.token,
    nonce: attempt.nonce,
  })
  if (error) toast(getT().account.unavailable, 'alert')
}

const AI_ERRORS = ['signed-out', 'player-limit', 'app-limit', 'voice-limit', 'busy', 'unavailable'] as const
export type AiError = (typeof AI_ERRORS)[number]

/** The AI runs on the server: one function organizes text, the other turns a recording into text. */
export async function askAi(
  name: 'plan-missions' | 'transcribe-voice',
  body: Record<string, unknown> | FormData,
): Promise<{ data: unknown } | { error: AiError }> {
  try {
    const db = await connect()
    const { data, error } = await db.functions.invoke<unknown>(name, { body })
    if (!error) return { data }
    const answer = (await (error as { context: Response }).context.json()) as { error?: string }
    return { error: AI_ERRORS.find((e) => e === answer.error) ?? 'unavailable' }
  } catch {
    return { error: 'unavailable' } // No connection, or an answer that isn't ours.
  }
}

function forget() {
  useCloud.setState({ account: null, status: 'saving' })
  setLink(null)
}

/** Leaves nothing behind in the browser, so it waits until everything is in the cloud. */
export async function signOut() {
  await sync()
  if (useCloud.getState().status !== 'saved') return toast(getT().account.notSaved, 'alert')
  forget()
  useHudStore.getState().replaceAll(freshHud())
  useUiStore.getState().set({ selectedId: null, selectedPlaceId: null })
  await (await connect()).auth.signOut({ scope: 'local' })
  toast(getT().account.signedOut)
}

/** Erases the account and its save. The missions stay in this browser. */
export async function deleteAccount() {
  const db = await connect()
  const { error } = await db.rpc('delete_account')
  if (error) return toast(getT().account.deleteFailed, 'alert')
  forget()
  await db.auth.signOut({ scope: 'local' })
  toast(getT().account.deleted)
}

export function startCloud() {
  if (!useCloud.getState().available) return

  useHudStore.subscribe((state, before) => {
    if (applying || writesPaused()) return
    if (useCloud.getState().account) {
      useCloud.setState({ status: 'saving' })
      schedule(SAVE_DELAY)
    } else if (state.missions.length === 1 && !before.missions.length && !read(LINK_KEY)) {
      const t = getT().account
      useUiStore
        .getState()
        .toast({ tone: 'info', text: t.hint, action: { label: t.signInShort, run: () => void signIn() } })
    }
  })
  // Coming back to the tab picks up what other devices did. Leaving it saves right away.
  document.addEventListener('visibilitychange', () => void sync())
  window.addEventListener('online', () => void sync())

  const reply = takeGoogleReply(location.hash)
  // The token must not stay in the address bar or the history.
  if (reply) history.replaceState(null, '', location.pathname + location.search)
  if (reply === 'cancelled') toast(getT().account.cancelled, 'alert')
  const signingIn = reply && reply !== 'cancelled' ? reply : null
  if (!signingIn && !read(SESSION_KEY)) return
  void connect()
    .then((db) => {
      db.auth.onAuthStateChange((_, session) => {
        const user = session?.user
        if (!user) return useCloud.setState({ account: null })
        if (useCloud.getState().account?.id === user.id) return
        useCloud.setState({ account: { id: user.id, email: user.email ?? '' }, status: 'saving' })
        // The client holds a lock during this callback, so the first request waits its turn.
        schedule(0)
      })
      if (signingIn) return finishSignIn(db, signingIn)
    })
    .catch(() => {
      // The client didn't download. Data stays in the browser until the next visit.
      if (signingIn) toast(getT().account.unavailable, 'alert')
    })
}
