/** Suggestions made by the AI. They live here until the player confirms or discards each one. */
import { create } from 'zustand'
import { getT } from '../i18n/useT'
import { now } from '../utils/clock'
import { findSpots, type Spot } from '../utils/geocode'
import { MAX_PLAN_TEXT, planRequest, readPlan, type SuggestedMission, type SuggestedPlace } from '../utils/plan'
import { record, type Recording } from '../utils/recorder'
import { askAi, useCloud, type AiError } from './cloud'
import { defaultDueAt } from './editor'
import { createPlace, runTick, sound } from './game'
import { useHudStore } from './useHudStore'
import { useUiStore } from './useUiStore'

type Answer = 'pending' | 'saved' | 'discarded'

export interface PlaceCard extends SuggestedPlace {
  answer: Answer
  /** Undefined while the search is running. */
  spots?: Spot[]
  chosen: Spot | null
  /** Set once the place is saved. */
  placeId?: string
}

export interface MissionCard extends SuggestedMission {
  answer: Answer
}

interface AssistantState {
  open: boolean
  text: string
  thinking: boolean
  voice: 'off' | 'asking' | 'recording' | 'transcribing'
  error: AiError | 'nothing' | 'mic-blocked' | 'no-mic' | 'no-speech' | null
  places: PlaceCard[]
  missions: MissionCard[]
}

const blank: Omit<AssistantState, 'open'> = {
  text: '',
  thinking: false,
  voice: 'off',
  error: null,
  places: [],
  missions: [],
}

export const useAssistant = create<AssistantState>()(() => ({ open: false, ...blank }))
const { getState: get, setState: set } = useAssistant

/** Changes with each request, so an answer nobody is waiting for anymore is ignored. */
let request = 0

/** Closing keeps the cards, so a suggestion isn't lost by accident. */
export const openAssistant = () => set({ open: true })
export function closeAssistant() {
  dropVoice()
  set({ open: false })
}
export function startOver() {
  request++
  dropVoice()
  set(blank)
}

// The cards belong to whoever asked for them.
useCloud.subscribe((state, before) => {
  if (before.account && state.account?.id !== before.account.id) startOver()
})

const patchPlace = (key: string, patch: Partial<PlaceCard>) =>
  set((s) => ({ places: s.places.map((p) => (p.key === key ? { ...p, ...patch } : p)) }))

const answerMission = (key: string, answer: Answer) =>
  set((s) => ({ missions: s.missions.map((m) => (m.key === key ? { ...m, answer } : m)) }))

let recording: Recording | null = null
/** Like `request`, for the voice. */
let take = 0

/** Nobody is listening anymore: the microphone goes off and nothing is sent. */
function dropVoice() {
  take++
  recording?.cancel()
  recording = null
  set({ voice: 'off' })
}

export const stopRecording = () => recording?.stop()

/** What is said goes into the text field, so the player can fix it before asking the AI. */
export async function startRecording() {
  if (get().voice !== 'off' || get().thinking) return
  const id = ++take
  set({ voice: 'asking', error: null })
  try {
    const started = await record((audio) => id === take && void transcribe(audio, id))
    if (id !== take) return started.cancel()
    recording = started
    set({ voice: 'recording' })
  } catch (error) {
    if (id !== take) return
    const blocked = error instanceof DOMException && error.name === 'NotAllowedError'
    set({ voice: 'off', error: blocked ? 'mic-blocked' : 'no-mic' })
  }
}

async function transcribe(audio: Blob, id: number) {
  recording = null
  set({ voice: 'transcribing' })
  const body = new FormData()
  body.set('audio', audio)
  const answer = await askAi('transcribe-voice', body)
  if (id !== take) return
  if ('error' in answer) return set({ voice: 'off', error: answer.error })
  const said = (answer.data as { text?: unknown } | null)?.text
  if (typeof said !== 'string' || !said.trim()) return set({ voice: 'off', error: 'no-speech' })
  // Adds to what was already there.
  const text = `${get().text.trimEnd()} ${said.trim()}`.trim().slice(0, MAX_PLAN_TEXT)
  set({ voice: 'off', text })
}

export async function askForPlan() {
  const { text, thinking, voice } = get()
  if (!text.trim() || thinking || voice !== 'off') return
  const id = ++request
  set({ thinking: true, error: null })
  const { places, player } = useHudStore.getState()
  const time = now()
  const answer = await askAi('plan-missions', planRequest(text, places, time))
  if (id !== request) return
  if ('error' in answer) return set({ thinking: false, error: answer.error })
  const plan = readPlan(answer.data, places, time, defaultDueAt())
  if (!plan.places.length && !plan.missions.length) return set({ thinking: false, error: 'nothing' })
  set({
    thinking: false,
    places: plan.places.map((p) => ({
      ...p,
      answer: 'pending',
      spots: p.search ? undefined : [],
      chosen: null,
    })),
    missions: plan.missions.map((m) => ({ ...m, answer: 'pending' })),
  })
  // One at a time: the address service is free and shared.
  for (const { key, search } of plan.places) {
    if (!search) continue
    const spots = await findSpots(search, player.base)
    if (id !== request) return
    // With several results only the player knows which one is right.
    patchPlace(key, { spots, chosen: spots.length === 1 ? spots[0] : null })
  }
}

export const chooseSpot = (key: string, chosen: Spot) => patchPlace(key, { chosen })
export const discardPlace = (key: string) => patchPlace(key, { answer: 'discarded' })
export const discardMission = (key: string) => answerMission(key, 'discarded')

const placeSaved = (key: string) => (placeId: string) => patchPlace(key, { answer: 'saved', placeId })

export function confirmPlace({ key, kind, name, chosen }: PlaceCard) {
  if (!chosen) return
  sound('click')
  const location = { lng: chosen.lng, lat: chosen.lat }
  placeSaved(key)(createPlace({ kind, location, name: name || getT().places.kinds[kind] }).id)
}

/** Opens the usual form. Without a spot it starts by asking for one on the map. */
export function editSuggestedPlace({ key, kind, name }: PlaceCard, spot: Spot | null) {
  const location = spot ? { lng: spot.lng, lat: spot.lat } : undefined
  useUiStore.getState().set({
    view: 'map',
    picking: location ? null : 'place',
    placeEditor: { draft: { kind, name, location }, onSaved: placeSaved(key) },
  })
}

/** Where the mission goes, or the card of the place that has to be answered first. */
export function missionTarget(at: MissionCard['at'], cards: PlaceCard[]) {
  const card = at.type === 'new' ? cards.find((p) => p.key === at.key) : undefined
  if (card?.answer === 'pending') return { waitingFor: card }
  const placeId = at.type === 'place' ? at.placeId : card?.placeId
  const exists = useHudStore.getState().places.some((p) => p.id === placeId)
  return {
    location: placeId && exists ? { type: 'place' as const, placeId } : { type: 'base' as const },
  }
}

export function confirmMission({ key, draft, at }: MissionCard) {
  const { location } = missionTarget(at, get().places)
  if (!location) return
  sound('click')
  useHudStore.getState().addMission({ ...draft, location })
  answerMission(key, 'saved')
  runTick()
}

export function editSuggestedMission({ key, draft, at }: MissionCard) {
  const { location } = missionTarget(at, get().places)
  if (!location) return
  useUiStore.getState().set({
    view: 'map',
    editor: { draft: { ...draft, location }, onSaved: () => answerMission(key, 'saved') },
  })
}
