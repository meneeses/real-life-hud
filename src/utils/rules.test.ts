import { describe, expect, it } from 'vitest'
import type { Mission, Place, PlayerState } from '../types/hud'
import { freeSlot, missionPosition, orbitPosition } from './baseOrbit'
import { cityFromTimeZone, locate, PHILADELPHIA } from './location'
import { groupByPlace, openAt, releaseMissions } from './places'
import { clampToRadar, offsetByPixels, pixelOffset } from './radarMath'
import { complete, dayStreak, levelProgress, remove, tick, wantedStars } from './wantedEngine'

const NOW = Date.parse('2026-12-16T17:21:00Z')
const HOUR = 3_600_000
const iso = (offset: number) => new Date(NOW + offset).toISOString()

const mission = (patch: Partial<Mission> = {}): Mission => ({
  id: 'a',
  title: 'A',
  category: 'work',
  dueAt: iso(HOUR),
  rewardCash: 350,
  rewardXp: 120,
  wantedImpact: 1,
  status: 'active',
  location: { type: 'base', slot: 0 },
  createdAt: iso(-HOUR),
  ...patch,
})
const player = (patch: Partial<PlayerState> = {}): PlayerState => ({
  cash: 100,
  xp: 0,
  residualHeat: 0,
  cleanSince: null,
  starFreeSince: null,
  base: PHILADELPHIA,
  baseSource: 'manual',
  ...patch,
})

describe('places', () => {
  const gym: Place = { id: 'gym', kind: 'gym', name: 'Gym', location: { lng: 1, lat: 2 } }
  const home: Place = { id: 'home', kind: 'home', name: 'Home', location: { lng: 3, lat: 4 } }
  const at = { type: 'place', placeId: 'gym' } as const

  it('lists only the open missions of a place, next deadline first', () => {
    const missions = [
      mission({ id: 'later', location: at, dueAt: iso(5 * HOUR) }),
      mission({ id: 'done', location: at, status: 'completed' }),
      mission({ id: 'soon', location: at, dueAt: iso(HOUR) }),
      mission({ id: 'elsewhere' }),
    ]
    expect(openAt(missions, 'gym').map((m) => m.id)).toEqual(['soon', 'later'])
  })

  it('keeps missions at the same spot when their place is deleted', () => {
    const before = mission({ location: at })
    const [after] = releaseMissions([before], gym)
    expect(after.location.type).toBe('geo')
    expect(missionPosition(after, PHILADELPHIA, [])).toEqual(missionPosition(before, PHILADELPHIA, [gym]))
  })

  it('puts every mission in exactly one group and keeps empty places', () => {
    const missions = [mission({ location: at }), mission(), mission({ location: { type: 'geo', lng: 0, lat: 0 } })]
    const groups = groupByPlace(missions, [gym, home])
    expect(groups.map((g) => [g.key, g.missions.length])).toEqual([
      ['gym', 1],
      ['home', 0],
      ['base', 1],
      ['geo', 1],
    ])
  })
})

describe('wanted engine', () => {
  it('turns a mission overdue only after its deadline, and reports it once', () => {
    expect(tick([mission()], player(), NOW).newlyOverdue).toHaveLength(0)
    const late = tick([mission()], player(), NOW + 2 * HOUR)
    expect(late.missions[0].status).toBe('overdue')
    expect(late.newlyOverdue).toHaveLength(1)
    expect(tick(late.missions, player(), NOW + 3 * HOUR).newlyOverdue).toHaveLength(0)
  })

  it('caps stars at five', () => {
    const many = Array.from({ length: 8 }, (_, i) => mission({ id: `${i}`, status: 'overdue' }))
    expect(wantedStars(many, 2)).toBe(5)
    expect(complete(many, player(), '0', NOW)!.result.starsRemoved).toBe(0)
  })

  it('pays the reward and removes the star of an overdue mission', () => {
    const out = complete([mission({ status: 'overdue' })], player(), 'a', NOW)!
    expect(out.player).toMatchObject({ cash: 450, xp: 120 })
    expect(out.result.starsRemoved).toBe(1)
    expect(out.missions[0].completedAt).toBe(iso(0))
  })

  it('removes residual heat only when the mission carries the bonus', () => {
    const hot = player({ residualHeat: 1 })
    expect(complete([mission()], hot, 'a', NOW)!.result.starsRemoved).toBe(0)
    const out = complete([mission({ wantedRelief: 1 })], hot, 'a', NOW)!
    expect(out.result.starsRemoved).toBe(1)
    expect(out.player.residualHeat).toBe(0)
  })

  it('cannot complete a mission twice', () => {
    expect(complete([mission({ status: 'completed' })], player(), 'a', NOW)).toBeNull()
  })

  it('keeps the star when an overdue mission is deleted', () => {
    const out = remove([mission({ status: 'overdue' })], player(), 'a')
    expect(wantedStars(out.missions, out.player.residualHeat)).toBe(1)
    expect(remove([mission()], player(), 'a').player.residualHeat).toBe(0)
  })

  it('cools one residual star per clean day, and restarts when something is late', () => {
    const first = tick([], player({ residualHeat: 2 }), NOW).player
    expect(first.cleanSince).toBe(iso(0))
    expect(tick([], first, NOW + 23 * HOUR).player.residualHeat).toBe(2)
    expect(tick([], first, NOW + 25 * HOUR).player.residualHeat).toBe(1)
    expect(tick([], first, NOW + 49 * HOUR).player).toMatchObject({ residualHeat: 0, cleanSince: null })
    expect(
      tick([mission({ status: 'overdue' })], first, NOW + 25 * HOUR).player,
    ).toMatchObject({ residualHeat: 2, cleanSince: null })
  })

  it('computes level and streak', () => {
    expect(levelProgress(1250)).toEqual({ level: 3, progress: 0.5 })
    const done = [0, 1, 2, 4].map((d) => mission({ id: `${d}`, completedAt: iso(-d * 24 * HOUR) }))
    expect(dayStreak(done, NOW)).toBe(3)
    expect(dayStreak(done.slice(1), NOW)).toBe(2)
    expect(dayStreak([], NOW)).toBe(0)
  })
})

describe('radar', () => {
  it('keeps points inside untouched', () => {
    expect(clampToRadar({ x: 10, y: -20 }, 200, 100)).toEqual({ x: 110, y: 30, clamped: false })
  })

  it.each([
    ['east', { x: 500, y: 0 }, { x: 200, y: 50 }],
    ['west', { x: -500, y: 0 }, { x: 0, y: 50 }],
    ['north', { x: 0, y: -500 }, { x: 100, y: 0 }],
    ['south', { x: 0, y: 500 }, { x: 100, y: 100 }],
    ['corner', { x: 1000, y: 500 }, { x: 200, y: 100 }],
  ])('pins a far point to the %s edge', (_, offset, expected) => {
    expect(clampToRadar(offset, 200, 100)).toEqual({ ...expected, clamped: true })
  })

  it('preserves direction when clamping', () => {
    const p = clampToRadar({ x: 300, y: -90 }, 200, 100, 5)
    expect(Math.atan2(p.y - 50, p.x - 100)).toBeCloseTo(Math.atan2(-90, 300))
  })

  it('puts north up at bearing 0 and east up at bearing 90', () => {
    const north = pixelOffset(PHILADELPHIA, { ...PHILADELPHIA, lat: 40 }, 13, 0)
    expect(north.x).toBeCloseTo(0)
    expect(north.y).toBeLessThan(0)
    const east = pixelOffset(PHILADELPHIA, { ...PHILADELPHIA, lng: -75.1 }, 13, 90)
    expect(east.x).toBeCloseTo(0)
    expect(east.y).toBeLessThan(0)
  })

  it('round-trips pixels and coordinates', () => {
    const p = offsetByPixels(PHILADELPHIA, 120, -75, 13.4, 35)
    const back = pixelOffset(PHILADELPHIA, p, 13.4, 35)
    expect(back.x).toBeCloseTo(120, 4)
    expect(back.y).toBeCloseTo(-75, 4)
  })
})

describe('base orbit', () => {
  it('never overlaps blips at the default zoom', () => {
    const points = Array.from({ length: 20 }, (_, i) => orbitPosition(PHILADELPHIA, i))
    for (const [i, a] of points.entries()) {
      for (const b of [PHILADELPHIA, ...points.slice(i + 1)]) {
        const { x, y } = pixelOffset(a, b, 13.4, 0)
        expect(Math.hypot(x, y)).toBeGreaterThan(50)
      }
    }
  })

  it('reuses the first slot left by a finished mission', () => {
    const at = (slot: number, patch = {}) => mission({ location: { type: 'base', slot }, ...patch })
    expect(freeSlot([at(0), at(1, { status: 'completed' }), at(2)])).toBe(1)
  })
})

describe('location', () => {
  it('maps the time zone to a city, with a fallback', () => {
    expect(cityFromTimeZone('America/Sao_Paulo').lat).toBeCloseTo(-23.55, 1)
    expect(cityFromTimeZone('Mars/Olympus')).toEqual(PHILADELPHIA)
  })

  it('reports a denied, missing or granted position', async () => {
    const geo = (code: number) =>
      ({ getCurrentPosition: (_: unknown, fail: (e: unknown) => void) => fail({ code }) }) as never
    expect(await locate(geo(1))).toBe('denied')
    expect(await locate(geo(3))).toBe('unavailable')
    const ok = {
      getCurrentPosition: (done: (p: unknown) => void) =>
        done({ coords: { longitude: 1, latitude: 2 } }),
    } as never
    expect(await locate(ok)).toEqual({ lng: 1, lat: 2 })
  })
})
