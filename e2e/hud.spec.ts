import { expect, test, type Page } from '@playwright/test'

const stars = (page: Page) => page.getByTestId('wanted')
const blip = (page: Page, title: string) => page.getByRole('button', { name: `Mission: ${title}` })
const list = (page: Page) => page.getByRole('region', { name: "Today's missions" })
const card = (page: Page) => page.getByRole('region', { name: /./ }).filter({ hasText: 'Reward:' })

const localInput = (offsetMinutes: number) => {
  const d = new Date(Date.now() + offsetMinutes * 60_000)
  // The page runs in São Paulo time (UTC-3, no daylight saving).
  return new Date(d.getTime() - 3 * 3_600_000).toISOString().slice(0, 16)
}

async function center(page: Page, title: string) {
  const box = (await blip(page, title).boundingBox())!
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

let errors: string[]
test.beforeEach(({ page }) => {
  errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
})
test.afterEach(() => expect(errors).toEqual([]))

test('a mission placed on the map goes overdue, gets finished and survives a reload', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('.maplibregl-canvas').first()).toBeVisible()
  await page.getByRole('button', { name: 'New mission' }).click()

  await page.getByRole('button', { name: 'Add mission' }).click()
  await expect(page.getByText('Give the mission a name.')).toBeVisible()

  await page.getByLabel('What needs doing?').fill('Ship it')
  await page.getByText('Major').click()
  await page.getByLabel('Deadline').fill(localInput(-10))
  await page.getByRole('button', { name: 'On the map', exact: true }).click()
  await page.mouse.click(600, 300)
  await expect(page.getByLabel('What needs doing?')).toHaveValue('Ship it')
  await page.getByRole('button', { name: 'Add mission' }).click()

  await expect(list(page).getByText('Overdue')).toBeVisible()
  await expect(stars(page)).toHaveAttribute('data-stars', '1')
  await page.waitForTimeout(1400) // Fly-to puts the mission at the center.
  const at = await center(page, 'Ship it')
  expect(Math.hypot(at.x - 672, at.y - 378)).toBeLessThan(4)

  await page.getByRole('button', { name: 'Mission passed' }).click()
  await expect(page.getByTestId('passed')).toContainText('+$350')
  await expect(page.getByTestId('passed')).toContainText('-1')
  await page.keyboard.press('Escape')
  await expect(page.getByTestId('passed')).toBeHidden()
  await expect(stars(page)).toHaveAttribute('data-stars', '0')

  await page.reload()
  await expect(page.getByText('Balance: $ 350')).toBeAttached()
  await page.getByRole('button', { name: 'Missions', exact: true }).click()
  await page.getByRole('button', { name: 'Completed' }).click()
  await expect(page.getByText('Ship it')).toBeVisible()
})

test('the overlay closes by itself', async ({ page }) => {
  await page.goto('/?demo')
  await page.getByRole('button', { name: 'Mission passed' }).click()
  await expect(page.getByTestId('passed')).toBeVisible()
  await expect(page.getByTestId('passed')).toBeHidden({ timeout: 4000 })
  await expect(stars(page)).toHaveAttribute('data-stars', '1')
})

test('blips stay anchored through selection and zoom', async ({ page }) => {
  await page.goto('/?demo')
  await blip(page, 'Read 20 pages').click()
  await expect(card(page)).toContainText('Read 20 pages')
  await expect(list(page).getByRole('button', { name: /Read 20 pages/ })).toHaveAttribute('aria-pressed', 'true')
  await page.waitForTimeout(1400)
  const distance = async () => {
    const a = await center(page, 'Finish the prototype')
    const b = await center(page, 'Read 20 pages')
    return Math.hypot(a.x - b.x, a.y - b.y)
  }
  const before = await distance()
  await page.locator('.main-map canvas').focus()
  await page.keyboard.press('-')
  await page.waitForTimeout(900)
  expect((await distance()) / before).toBeCloseTo(0.5, 1)
})

test('demo mode moves time and never touches real missions', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'New mission' }).click()
  await page.getByLabel('What needs doing?').fill('Real one')
  await page.getByLabel('Deadline').fill(localInput(60 * 24 * 3))
  await page.getByRole('button', { name: 'Add mission' }).click()
  await expect(page.getByText('1 mission on later days')).toBeVisible()
  const saved = () => page.evaluate(() => localStorage.getItem('hud-da-vida-real'))
  const before = await saved()

  await page.keyboard.press('Shift+D')
  await expect(stars(page)).toHaveAttribute('data-stars', '2')
  await page.getByRole('button', { name: '+30 min' }).click()
  await page.getByRole('button', { name: '+30 min' }).click()
  await expect(page.getByText('Wed 18:21')).toBeVisible()
  await expect(stars(page)).toHaveAttribute('data-stars', '3')
  await page.getByRole('button', { name: 'Force overdue' }).click()
  await expect(stars(page)).toHaveAttribute('data-stars', '4')
  await page.getByRole('button', { name: 'Mission passed' }).click()
  await page.keyboard.press('Escape')
  expect(await saved()).toBe(before)

  await page.keyboard.press('Shift+D')
  await expect(page.getByText('1 mission on later days')).toBeVisible()
  await expect(stars(page)).toHaveAttribute('data-stars', '0')
  expect(await saved()).toBe(before)
})

test('deleting an overdue mission keeps the star, and undo brings it back', async ({ page }) => {
  await page.goto('/?demo')
  await list(page).getByRole('button', { name: /Send the proposal/ }).click()
  await page.getByRole('button', { name: 'Delete mission' }).click()
  await expect(stars(page)).toHaveAttribute('data-stars', '2')
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(list(page).getByText('Send the proposal')).toBeVisible()
  await expect(stars(page)).toHaveAttribute('data-stars', '2')
})

test('language and skin persist', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Mudar para português' }).click()
  await page.getByRole('button', { name: 'Configurações' }).click()
  await page.getByText('Classic 2004').click()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Missões de hoje' })).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'classic-2004')
  await expect(page.locator('html')).toHaveAttribute('lang', 'pt-BR')
})

test('M hides the panels, but not while typing', async ({ page }) => {
  await page.goto('/?demo')
  await page.keyboard.press('m')
  await expect(list(page)).toBeHidden()
  await page.keyboard.press('m')
  await expect(list(page)).toBeVisible()
  await page.getByRole('button', { name: 'New mission' }).click()
  await page.getByLabel('What needs doing?').pressSequentially('Mm')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toBeHidden()
  await expect(list(page)).toBeVisible()
})

const savedBase = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('hud-da-vida-real') ?? '{}').state?.player)

test('uses the granted location as the base', async ({ browser }) => {
  const context = await browser.newContext({
    geolocation: { longitude: -9.1393, latitude: 38.7223 },
    permissions: ['geolocation'],
  })
  const page = await context.newPage()
  await page.goto('/')
  await page.getByRole('button', { name: 'Use my location' }).click()
  await expect(page.getByText('Base updated')).toBeVisible()
  expect(await savedBase(page)).toMatchObject({ baseSource: 'gps', base: { lng: -9.1393, lat: 38.7223 } })
  await context.close()
})

test('falls back to picking the base when location is refused', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.geolocation.getCurrentPosition = (_, fail) => fail?.({ code: 1 } as GeolocationPositionError)
  })
  await page.goto('/')
  await expect(page.locator('.maplibregl-canvas').first()).toBeVisible()
  await page.getByRole('button', { name: 'Use my location' }).click()
  await expect(page.getByText(/Location access is blocked/)).toBeVisible()
  await page.getByRole('button', { name: 'Pick on the map' }).click()
  await page.mouse.click(700, 300)
  await expect(page.getByText('Base updated')).toBeVisible()
  expect((await savedBase(page)).baseSource).toBe('manual')
})

test('missions keep working when the map is down', async ({ page }) => {
  await page.route(/openfreemap/, (route) => route.abort())
  await page.goto('/')
  await expect(page.getByRole('alert')).toContainText("The map couldn't load")
  await page.getByRole('button', { name: 'New mission' }).click()
  await page.getByLabel('What needs doing?').fill('Offline')
  await page.getByRole('button', { name: 'Add mission' }).click()
  await expect(card(page)).toContainText('Offline')
  errors = [] // The blocked requests are the point of this test.
})

test('fits a phone without sideways scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto('/?demo')
  await page.getByRole('button', { name: 'Close mission card' }).click()
  await list(page).getByRole('button', { name: /Gym workout/ }).click()
  await expect(card(page)).toContainText('Gym workout')
  const demo = (await page.getByRole('group', { name: 'Demo controls' }).boundingBox())!
  const wanted = (await stars(page).boundingBox())!
  expect(demo.x + demo.width).toBeLessThan(wanted.x)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375)
})

test('flies out to the globe and back to the base', async ({ page }) => {
  await page.goto('/?demo')
  await expect(page).toHaveTitle('Real Life HUD')
  await expect(page.locator('.main-map')).toHaveAttribute('data-ready', 'true', { timeout: 20_000 })
  await expect(blip(page, 'Read 20 pages')).toBeVisible()
  await page.getByRole('button', { name: 'See the globe' }).click()
  await expect(page.locator('.main-map')).toHaveAttribute('data-far', 'true')
  await expect(blip(page, 'Read 20 pages')).toBeHidden()
  await page.waitForTimeout(2600)
  await page.getByRole('button', { name: 'Back to my base' }).click()
  await expect(page.getByRole('button', { name: 'See the globe' })).toBeVisible()
  await expect(blip(page, 'Read 20 pages')).toBeVisible()
  await page.getByRole('button', { name: 'Mudar para português' }).click()
  await expect(page).toHaveTitle('HUD da Vida Real')
})

test('a place holds its missions, on the map and in the Missions tab', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('.maplibregl-canvas').first()).toBeVisible()
  await page.getByRole('button', { name: 'Add a place' }).click()
  await page.mouse.click(760, 330)
  await page.getByRole('radio', { name: 'Gym' }).check({ force: true })
  await page.getByRole('button', { name: 'Save place' }).click()

  const marker = page.getByRole('button', { name: /^Place: Gym/ })
  const placeCard = page.getByRole('region', { name: 'Gym' })
  await expect(placeCard).toContainText('Nothing to do here')
  for (const title of ['Leg day', 'Renew the plan']) {
    await placeCard.getByRole('button', { name: 'New mission here' }).click()
    await page.getByLabel('What needs doing?').fill(title)
    await page.getByRole('button', { name: 'Add mission' }).click()
    await marker.click()
  }
  await expect(marker).toHaveAccessibleName('Place: Gym, 2 open')
  await expect(page.getByRole('button', { name: 'Mission: Leg day' })).toHaveCount(0)

  // Finishing one goes back to what is left at the place.
  await placeCard.getByRole('button', { name: /Leg day/ }).click()
  await page.getByRole('button', { name: 'Mission passed' }).click()
  await page.keyboard.press('Escape')
  await expect(placeCard).toContainText('1 open, 1 done')

  await page.reload()
  await page.getByRole('button', { name: 'Missions', exact: true }).click()
  await expect(page.getByRole('region', { name: 'Gym' })).toContainText('Renew the plan')

  // Deleting the place keeps its mission, and undo puts it back.
  await page.getByRole('button', { name: 'Show Gym on the map' }).click()
  await page.getByRole('button', { name: 'Delete place' }).click()
  await expect(marker).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Mission: Renew the plan' })).toBeVisible()
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(marker).toHaveAccessibleName('Place: Gym, 1 open')
})

const tab = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const trophy = (page: Page, id: string) => page.getByTestId(`achievement-${id}`)
const ago = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString()

/** Saves data before the app starts, once, so a reload keeps what the app wrote. */
async function seed(page: Page, version: number, player: object, missions: object[]) {
  const base = { cash: 0, xp: 0, residualHeat: 0, cleanSince: null, base: { lng: -75.18, lat: 39.95 }, baseSource: 'manual' }
  const state = {
    missions: missions.map((m, i) => ({
      id: `seed-${i}`,
      title: `Seed ${i}`,
      category: 'work',
      dueAt: ago(-5),
      rewardCash: 200,
      rewardXp: 70,
      wantedImpact: 1,
      status: 'active',
      location: { type: 'base', slot: i },
      createdAt: ago(1),
      ...m,
    })),
    player: { ...base, ...player },
    ...(version > 1 && { achievements: {} }),
  }
  await page.addInitScript((value) => {
    if (!localStorage.getItem('hud-da-vida-real')) localStorage.setItem('hud-da-vida-real', value)
  }, JSON.stringify({ state, version }))
}

test('data from the first version upgrades, and crossing $10,000 unlocks City legend', async ({ page }) => {
  await seed(page, 1, { cash: 9900 }, [{ title: 'Last push' }])
  await page.goto('/')
  await tab(page, 'Missions').click()
  await page.getByRole('button', { name: /^Last push/ }).click()
  await page.getByRole('button', { name: 'Mission passed' }).click()
  await page.keyboard.press('Escape')
  await expect(page.getByText('Achievement unlocked: City legend')).toBeVisible()
  await page.getByRole('button', { name: 'View', exact: true }).click()
  await expect(trophy(page, 'legend')).toHaveAttribute('data-unlocked', 'true')
  await expect(trophy(page, 'legend')).toContainText('Unlocked')
  await expect(trophy(page, 'clean')).toContainText('0 of 3 days')

  await page.reload()
  await tab(page, 'Achievements').click()
  await expect(trophy(page, 'legend')).toHaveAttribute('data-unlocked', 'true')
  await expect(page.getByText('Achievement unlocked: City legend')).toBeHidden()
})

test('three days without a star unlock Clean record on the next visit', async ({ page }) => {
  await seed(page, 2, { starFreeSince: ago(4) }, [{}])
  await page.goto('/')
  await expect(page.getByText('Achievement unlocked: Clean record')).toBeVisible()
  await tab(page, 'Achievements').click()
  await expect(trophy(page, 'clean')).toHaveAttribute('data-unlocked', 'true')
})

test('stats are empty at first and count a real late mission', async ({ page }) => {
  await page.goto('/')
  await tab(page, 'Stats new').click()
  await expect(page.getByText('No numbers yet.')).toBeVisible()
  await tab(page, 'Map').click()
  await page.getByRole('button', { name: 'New mission' }).click()
  await page.getByLabel('What needs doing?').fill('Too late')
  await page.getByLabel('Deadline').fill(localInput(-10))
  await page.getByRole('button', { name: 'Add mission' }).click()
  await page.getByRole('button', { name: 'Mission passed' }).click()
  await page.keyboard.press('Escape')
  await tab(page, 'Stats new').click()
  await expect(page.getByTestId('on-time-rate')).toHaveText('0%')
  await expect(page.getByText('0 of 1 mission met the deadline')).toBeVisible()
})

test('the demo fills achievements and stats without saving them', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('.maplibregl-canvas').first()).toBeVisible()
  const saved = () => page.evaluate(() => localStorage.getItem('hud-da-vida-real'))
  const before = await saved()
  await page.keyboard.press('Shift+D')
  await tab(page, 'Achievements').click()
  await expect(page.getByText('1 of 3 unlocked')).toBeVisible()
  await expect(trophy(page, 'legend')).toContainText('$2,450 of $10,000')
  await tab(page, 'Stats new').click()
  await expect(page.getByTestId('on-time-rate')).toHaveText('80%')
  const week = page.getByRole('img', { name: 'This week. On time: 2. Late: 1.' })
  await week.hover()
  await expect(page.getByText('This week', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Force overdue' }).click()
  await expect(page.getByRole('img', { name: 'This week. On time: 2. Late: 2.' })).toBeVisible()
  expect(await saved()).toBe(before)

  await page.keyboard.press('Shift+D')
  await expect(page.getByText('No numbers yet.')).toBeVisible()
  await tab(page, 'Achievements').click()
  await expect(page.getByText('0 of 3 unlocked')).toBeVisible()
})

test('both tabs fit a phone in Portuguese, in every skin', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto('/?demo')
  await page.getByRole('button', { name: 'Mudar para português' }).click()
  for (const skin of ['Vice Neon', 'West Coast', 'Classic 2004']) {
    await page.getByRole('button', { name: 'Configurações' }).click()
    await page.getByText(skin).click()
    await page.keyboard.press('Escape')
    for (const [name, text] of [['Conquistas', '1 de 3 liberadas'], ['Estatísticas', '12 de 15 missões dentro do prazo']]) {
      await page.getByRole('button', { name, exact: true }).click()
      const panel = page.getByRole('region', { name, exact: true })
      await expect(panel).toContainText(text)
      expect(await panel.evaluate((el) => [...el.querySelectorAll('*')].filter((c) => c.getBoundingClientRect().right > 375).length)).toBe(0)
    }
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375)
})
