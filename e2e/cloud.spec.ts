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
    await page.getByRole('button', { name: 'Continue with Google' }).click()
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
