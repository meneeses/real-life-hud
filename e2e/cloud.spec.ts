import { createHash } from 'node:crypto'
import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test'

/** Stands in for the database: one row per player and the same revision check. */
class FakeCloud {
  rows = new Map<string, { version: number; revision: number; data: { missions: { title: string }[]; player: { cash: number } } }>()
  online = true
  deleted: string[] = []
  google = true
  exchanges: { id_token: string; nonce: string }[] = []

  async attach(context: BrowserContext) {
    await context.route(/supabase\.co/, async (route) => {
      const request = route.request()
      const url = new URL(request.url())
      const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }
      const json = (status: number, body: unknown) => route.fulfill({ status, headers, contentType: 'application/json', body: JSON.stringify(body) })
      if (!this.online) return route.abort()
      if (request.method() === 'OPTIONS') return route.fulfill({ status: 200, headers })
      if (url.pathname.endsWith('/settings')) return json(200, { external: { google: this.google } })
      if (url.pathname.endsWith('/token') && url.searchParams.get('grant_type') === 'id_token') {
        this.exchanges.push(request.postDataJSON())
        return json(200, JSON.parse(session('ana')))
      }
      if (url.pathname.endsWith('/logout')) return route.fulfill({ status: 204, headers })
      const token = request.headers().authorization?.split('.')[1] ?? ''
      const user = JSON.parse(Buffer.from(token, 'base64url').toString()).sub as string
      if (url.pathname.endsWith('/rpc/delete_account')) {
        this.rows.delete(user)
        this.deleted.push(user)
        return route.fulfill({ status: 204, headers })
      }
      const row = this.rows.get(user)
      if (request.method() === 'GET') return json(200, row ? [row] : [])
      const body = request.postDataJSON()
      if (request.method() === 'POST') {
        if (row) return json(409, { code: '23505', message: 'duplicate key' })
        this.rows.set(user, body)
        return json(201, [{ revision: body.revision }])
      }
      if (`eq.${row?.revision}` !== url.searchParams.get('revision')) return json(200, [])
      this.rows.set(user, body)
      return json(200, [{ revision: body.revision }])
    })
  }

  titles = (user = 'ana') => (this.rows.get(user)?.data.missions ?? []).map((m) => m.title).sort()
}

const session = (user: string) => {
  const exp = Math.floor(Date.now() / 1000) + 86_400
  const part = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url')
  return JSON.stringify({
    access_token: `${part({ alg: 'HS256', typ: 'JWT' })}.${part({ sub: user, exp, role: 'authenticated' })}.c2ln`,
    refresh_token: 'r',
    token_type: 'bearer',
    expires_in: 86_400,
    expires_at: exp,
    user: { id: user, email: `${user}@example.com`, aud: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: '' },
  })
}

// A microphone that beeps. Permission is still up to each test.
test.use({ launchOptions: { args: ['--use-fake-device-for-media-stream'] } })

// Two live maps per test take their time without a graphics card.
test.describe.configure({ timeout: 120_000 })

const opened: BrowserContext[] = []
test.afterEach(() => Promise.all(opened.splice(0).map((context) => context.close())))

async function device(browser: Browser, cloud: FakeCloud) {
  const context = await browser.newContext({ viewport: { width: 1344, height: 756 }, timezoneId: 'America/Sao_Paulo' })
  opened.push(context)
  await cloud.attach(context)
  const page = await context.newPage()
  await page.goto('/')
  return page
}

/** What coming back from Google leaves behind. */
async function signedIn(page: Page, user = 'ana') {
  await page.evaluate((value) => localStorage.setItem('hud-session', value), session(user))
  await page.reload()
}

const add = async (page: Page, title: string) => {
  await page.getByRole('button', { name: 'New mission' }).click()
  await page.getByLabel('What needs doing?').fill(title)
  await page.getByRole('button', { name: 'Add mission' }).click()
  await expect(page.getByRole('dialog')).toBeHidden()
}
const saved = (page: Page) =>
  expect(page.getByRole('button', { name: 'Account: Everything is saved to your account' })).toBeVisible()
const refocus = (page: Page) => page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
const localTitles = (page: Page) =>
  page.evaluate(() =>
    JSON.parse(localStorage.getItem('hud-da-vida-real') ?? '{}').state?.missions.map((m: { title: string }) => m.title).sort(),
  )
const mission = (page: Page, title: string) => page.getByRole('button', { name: `Mission: ${title}` })

test('a guest keeps everything on signing in, and gets it back after losing the browser data', async ({ browser }) => {
  const cloud = new FakeCloud()
  const page = await device(browser, cloud)
  await add(page, 'Made as a guest')
  await expect(page.getByText('Your missions are saved only in this browser.')).toBeVisible()
  await signedIn(page)
  await saved(page)
  expect(cloud.titles()).toEqual(['Made as a guest'])

  await page.evaluate(() => localStorage.clear())
  await signedIn(page)
  await expect(mission(page, 'Made as a guest')).toBeVisible()
  await saved(page)
  expect(cloud.titles()).toEqual(['Made as a guest'])
})

test('two devices join their changes, even ones made offline', async ({ browser }) => {
  const cloud = new FakeCloud()
  const laptop = await device(browser, cloud)
  const phone = await device(browser, cloud)
  await signedIn(laptop)
  await saved(laptop)
  await signedIn(phone)
  await saved(phone)

  cloud.online = false
  await add(phone, 'From the phone')
  await expect(phone.getByRole('button', { name: /^Account: Not saved/ })).toBeVisible({ timeout: 20_000 })
  cloud.online = true
  await add(laptop, 'From the laptop')
  await saved(laptop)
  expect(cloud.titles()).toEqual(['From the laptop'])

  await refocus(phone)
  await saved(phone)
  await expect(mission(phone, 'From the laptop')).toBeVisible()
  expect(cloud.titles()).toEqual(['From the laptop', 'From the phone'])

  // A deletion travels too, and doesn't come back.
  await mission(phone, 'From the laptop').click()
  await phone.getByRole('button', { name: 'Delete mission' }).click()
  await expect.poll(() => cloud.titles()).toEqual(['From the phone'])
  await refocus(laptop)
  await expect(mission(laptop, 'From the phone')).toBeVisible()
  await expect(mission(laptop, 'From the laptop')).toHaveCount(0)
  expect(await localTitles(laptop)).toEqual(['From the phone'])
})

test('signing out clears the browser, but never before everything is saved', async ({ browser }) => {
  const cloud = new FakeCloud()
  const page = await device(browser, cloud)
  await signedIn(page)
  await saved(page)
  cloud.online = false
  await add(page, 'Unsaved')
  await page.getByRole('button', { name: /^Account/ }).click()
  await expect(page.getByText('ana@example.com')).toBeVisible()
  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page.getByText(/Your last changes aren't in your account yet/)).toBeVisible({ timeout: 20_000 })
  expect(await localTitles(page)).toEqual(['Unsaved'])

  cloud.online = true
  await page.getByRole('button', { name: /^Account/ }).click()
  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page.getByText('Signed out. Your progress is in your account.')).toBeVisible()
  expect(await localTitles(page)).toEqual([])
  expect(cloud.titles()).toEqual(['Unsaved'])

  // The next player on this computer starts clean.
  await signedIn(page, 'bia')
  await saved(page)
  expect(cloud.titles('bia')).toEqual([])
  expect(cloud.titles()).toEqual(['Unsaved'])
})

test('deleting the account asks first and leaves the missions in the browser', async ({ browser }) => {
  const cloud = new FakeCloud()
  const page = await device(browser, cloud)
  await signedIn(page)
  await add(page, 'Stays here')
  await saved(page)
  await page.getByRole('button', { name: /^Account/ }).click()
  await page.getByRole('button', { name: 'Delete account' }).click()
  await page.getByRole('button', { name: 'Keep it' }).click()
  expect(cloud.deleted).toEqual([])
  await page.getByRole('button', { name: 'Delete account' }).click()
  await page.getByRole('button', { name: 'Delete account' }).click()
  await expect(page.getByText('Account deleted. Your missions are still in this browser.')).toBeVisible()
  expect(cloud.deleted).toEqual(['ana'])
  expect(await localTitles(page)).toEqual(['Stays here'])
  await expect(page.getByRole('button', { name: 'Save your progress' })).toBeVisible()
})

test('the demo never reaches the account', async ({ browser }) => {
  const cloud = new FakeCloud()
  const page = await device(browser, cloud)
  await signedIn(page)
  await add(page, 'Real one')
  await saved(page)
  const before = JSON.stringify(cloud.rows.get('ana'))
  await page.keyboard.press('Shift+D')
  await page.getByRole('button', { name: 'Mission passed' }).click()
  await page.keyboard.press('Escape')
  await refocus(page)
  await page.waitForTimeout(1800)
  expect(JSON.stringify(cloud.rows.get('ana'))).toBe(before)
  await page.keyboard.press('Shift+D')
  await expect(mission(page, 'Real one')).toBeVisible()
  await saved(page)
  expect(cloud.titles()).toEqual(['Real one'])
})

test('sign-in goes to Google under this site and comes back signed in', async ({ browser }) => {
  const cloud = new FakeCloud()
  const page = await device(browser, cloud)
  let reply = (request: URL) => `id_token=signed&state=${request.searchParams.get('state')}`
  let nonceSent = ''
  await page.context().route('https://accounts.google.com/**', (route) => {
    const request = new URL(route.request().url())
    nonceSent = request.searchParams.get('nonce')!
    const back = `${request.searchParams.get('redirect_uri')}#${reply(request)}`
    return route.fulfill({ contentType: 'text/html', body: `<script>location.replace(${JSON.stringify(back)})</script>` })
  })
  const start = async () => {
    await page.getByRole('button', { name: 'Save your progress' }).click()
    // Until the page opens again, what is on screen belongs to the previous attempt.
    const back = page.waitForEvent('domcontentloaded', (p) => !p.url().startsWith('https://accounts.google.com/'))
    await page.getByRole('button', { name: 'Continue with Google' }).click()
    await back
  }

  // A reply this tab didn't ask for, and a refusal, both leave the player signed out.
  reply = () => 'id_token=signed&state=forged'
  await start()
  await expect(page.getByText(/You weren't signed in/)).toBeVisible()
  expect(cloud.exchanges).toEqual([])
  reply = () => 'error=access_denied'
  await start()
  await expect(page.getByText(/You weren't signed in/)).toBeVisible()
  expect(cloud.exchanges).toEqual([])

  reply = (request) => `id_token=signed&state=${request.searchParams.get('state')}`
  await start()
  await saved(page)
  expect(page.url()).not.toContain('id_token')
  const [{ id_token, nonce }] = cloud.exchanges
  expect(id_token).toBe('signed')
  expect(createHash('sha256').update(nonce).digest('hex')).toBe(nonceSent)
})

test('sign-in goes to Google, or says so when it is unavailable', async ({ browser }) => {
  const cloud = new FakeCloud()
  cloud.google = false
  const page = await device(browser, cloud)
  await page.getByRole('button', { name: 'Save your progress' }).click()
  await page.getByRole('button', { name: 'Continue with Google' }).click()
  await expect(page.getByText(/Sign-in is unavailable right now/)).toBeVisible()
  cloud.google = true
  await page.getByRole('button', { name: 'Continue with Google' }).click()
  await page.waitForURL(/^https:\/\/accounts\.google\.com\//)
})

const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }
const suggestion = (page: Page, name: string) => page.getByRole('listitem', { name, exact: true })

test('the AI suggests places and missions, and only what is confirmed gets created', async ({ browser }) => {
  const cloud = new FakeCloud()
  const page = await device(browser, cloud)
  await page.getByRole('button', { name: 'Create with AI' }).click()
  await expect(page.getByRole('button', { name: 'Continue with Google' })).toBeVisible()
  await page.getByRole('button', { name: 'Close', exact: true }).click()
  await signedIn(page)
  await saved(page)

  let sent: { text: string } | undefined
  let limited = true
  await page.context().route(/functions\/v1\/plan-missions/, (route) => {
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 200, headers: cors })
    if (limited) return route.fulfill({ status: 429, headers: cors, json: { error: 'player-limit' } })
    sent = route.request().postDataJSON()
    const mission = { category: 'health', day: '2030-01-10', time: '15:00', size: 'standard', notes: null }
    return route.fulfill({
      headers: cors,
      json: {
        places: [
          { id: 'n1', kind: 'health', name: 'City Clinic', search: 'City Clinic' },
          { id: 'n2', kind: 'work', name: 'Work', search: null },
        ],
        missions: [
          { ...mission, title: 'See the doctor', place: 'n1' },
          { ...mission, title: 'Hand in the report', category: 'work', place: 'n2' },
          { ...mission, title: 'Call Ana', place: null },
          { ...mission, title: 'Not wanted', place: null },
        ],
      },
    })
  })
  await page.context().route('https://photon.komoot.io/**', (route) => {
    const spot = (street: string, lat: number) => ({
      properties: { name: 'City Clinic', street, city: 'São Paulo' },
      geometry: { coordinates: [-46.64, lat] },
    })
    return route.fulfill({ headers: cors, json: { features: [spot('First St', -23.55), spot('Second St', -23.56)] } })
  })

  await page.getByRole('button', { name: 'Create with AI' }).click()
  await page.getByLabel('What do you have to do?').fill('Doctor, report and Ana')
  await page.getByRole('button', { name: 'Organize' }).click()
  await expect(page.getByRole('alert')).toContainText("You've used all your AI requests for today")
  limited = false
  await page.getByRole('button', { name: 'Organize' }).click()
  await expect(page.getByText('6 to confirm')).toBeVisible()
  expect(sent?.text).toBe('Doctor, report and Ana')
  expect((await localTitles(page)) ?? []).toEqual([])

  // Two clinics: nothing is confirmed until the player says which one.
  const clinic = suggestion(page, 'City Clinic')
  await expect(clinic.getByRole('radio')).toHaveCount(2)
  await expect(clinic.getByRole('button', { name: 'Confirm' })).toHaveCount(0)
  const doctor = suggestion(page, 'See the doctor')
  await expect(doctor.getByText('Confirm the place first: City Clinic')).toBeVisible()
  await clinic.getByText('Second St').click()
  await clinic.getByRole('button', { name: 'Confirm' }).click()
  await doctor.getByRole('button', { name: 'Confirm' }).click()

  // No address: giving up on the map comes back here, and picking a spot saves the place.
  const work = suggestion(page, 'Work')
  await work.getByRole('button', { name: 'Pick on the map' }).click()
  await page.getByRole('button', { name: 'Cancel' }).click()
  await work.getByRole('button', { name: 'Pick on the map' }).click()
  await page.mouse.click(700, 300)
  await page.getByRole('button', { name: 'Save place' }).click()
  await expect(work.getByText('Created')).toBeVisible()

  const report = suggestion(page, 'Hand in the report')
  await report.getByRole('button', { name: 'Edit' }).click()
  await page.getByLabel('What needs doing?').fill('Send the report')
  await page.getByRole('button', { name: 'Add mission' }).click()
  await expect(report.getByText('Created')).toBeVisible()

  await suggestion(page, 'Not wanted').getByRole('button', { name: 'Discard' }).click()
  await expect(page.getByText('1 to confirm')).toBeVisible()
  // Closing by accident loses nothing.
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Create with AI' }).click()
  await suggestion(page, 'Call Ana').getByRole('button', { name: 'Confirm' }).click()
  await page.getByRole('button', { name: 'See the map' }).click()
  await expect(page.getByRole('dialog')).toBeHidden()

  const state = await page.evaluate(() => JSON.parse(localStorage.getItem('hud-da-vida-real')!).state)
  const at = Object.fromEntries(
    state.missions.map((m: { title: string; location: { type: string; placeId?: string } }) => [
      m.title,
      state.places.find((p: { id: string }) => p.id === m.location.placeId)?.name ?? m.location.type,
    ]),
  )
  expect(at).toEqual({ 'See the doctor': 'City Clinic', 'Send the report': 'Work', 'Call Ana': 'base' })
  expect(state.places[0]).toMatchObject({ kind: 'health', location: { lng: -46.64, lat: -23.56 } })
})

test('what is said becomes text the player can fix before asking the AI', async ({ browser }) => {
  const cloud = new FakeCloud()
  const page = await device(browser, cloud)
  await signedIn(page)
  await saved(page)
  let uploads = 0
  let heard: { status?: number; json: object } = { json: { text: ' buy bread tomorrow ' } }
  await page.context().route(/functions\/v1\/transcribe-voice/, (route) => {
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 200, headers: cors })
    expect(route.request().headers()['content-type']).toContain('multipart/form-data')
    uploads++
    return route.fulfill({ headers: cors, ...heard })
  })
  await page.getByRole('button', { name: 'Create with AI' }).click()
  const field = page.getByLabel('What do you have to do?')
  const speak = page.getByRole('button', { name: 'Speak', exact: true })
  const finish = page.getByRole('button', { name: 'Stop recording' })

  await speak.click()
  await expect(page.getByRole('alert')).toContainText('The microphone is blocked')
  await page.context().grantPermissions(['microphone'])

  await field.fill('Call Ana.')
  await speak.click()
  await expect(finish).toBeVisible()
  await expect(page.getByRole('button', { name: 'Organize' })).toBeDisabled()
  await expect(finish).toContainText('0:01')
  await finish.click()
  await expect(field).toHaveValue('Call Ana. buy bread tomorrow')
  await expect(page.getByRole('button', { name: 'Organize' })).toBeEnabled()

  // Closing in the middle sends nothing.
  await speak.click()
  await expect(finish).toBeVisible()
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Create with AI' }).click()
  await expect(speak).toBeVisible()
  expect(uploads).toBe(1)

  const says = async (message: string) => {
    await speak.click()
    await finish.click()
    await expect(page.getByRole('alert')).toContainText(message)
    await expect(field).toHaveValue('Call Ana. buy bread tomorrow')
  }
  heard = { json: { text: '' } }
  await says('Nothing was heard')
  heard = { status: 429, json: { error: 'voice-limit' } }
  await says("Today's recording limit")
})
