import { describe, expect, it } from 'vitest'
import { buildDemo, demoStart } from '../config/demoData'
import { migrateHud } from '../store/useHudStore'
import type { Mission, PlayerState } from '../types/hud'
import { achievementProgress, legendAt, speedrunnerAt, trackStarFree, unlock } from './achievements'
import { PHILADELPHIA } from './location'
import { completedByCategory, onTimeRate, weeklyStats, weekStart } from './stats'
import { dayStreak, tick } from './wantedEngine'

/** Local time, so the tests mean the same in every time zone. December 16, 2026 is a Wednesday. */
const at = (day: number, hours = 12, minutes = 0) => new Date(2026, 11, day, hours, minutes).getTime()
const iso = (time: number) => new Date(time).toISOString()

let id = 0
const mission = (patch: Partial<Mission> = {}): Mission => ({
  id: `${++id}`,
  title: 'A',
  category: 'work',
  dueAt: iso(at(30)),
  rewardCash: 100,
  rewardXp: 10,
  wantedImpact: 1,
  status: 'active',
  location: { type: 'base', slot: 0 },
  createdAt: iso(at(1)),
  ...patch,
})
const done = (time: number, patch: Partial<Mission> = {}) =>
  mission({ status: 'completed', completedAt: iso(time), ...patch })
const player = (patch: Partial<PlayerState> = {}): PlayerState => ({
  cash: 0,
  xp: 0,
  residualHeat: 0,
  cleanSince: null,
  starFreeSince: null,
  base: PHILADELPHIA,
  baseSource: 'manual',
  ...patch,
})

describe('clean record', () => {
  const track = (missions: Mission[], p: PlayerState, now: number) =>
    trackStarFree(p, tick(missions, p, now), now)

  it('starts with the first mission, not with an empty account', () => {
    expect(track([], player(), at(1)).starFreeSince).toBeNull()
    expect(track([mission()], player(), at(1)).starFreeSince).toBe(iso(at(1)))
  })

  it('is earned after three full days, dated when they were completed', () => {
    const p = player({ starFreeSince: iso(at(1)) })
    expect(track([mission()], p, at(4) - 1).cleanRecordAt).toBeNull()
    expect(track([mission()], p, at(4)).cleanRecordAt).toBe(iso(at(4)))
    expect(track([mission()], p, at(9)).cleanRecordAt).toBe(iso(at(4)))
  })

  it('is broken by a deadline missed while the app was closed', () => {
    const p = player({ starFreeSince: iso(at(1)) })
    const early = track([mission({ dueAt: iso(at(3)) })], p, at(9))
    expect(early).toEqual({ starFreeSince: null, cleanRecordAt: null })
    // Missed on the sixth day: the three clean days before it still count.
    const late = track([mission({ dueAt: iso(at(6)) })], p, at(9))
    expect(late).toEqual({ starFreeSince: null, cleanRecordAt: iso(at(4)) })
  })

  it('does not run while a leftover star remains, and counts from when it cooled', () => {
    const hot = player({ residualHeat: 1, cleanSince: iso(at(1)) })
    expect(track([], hot, at(1, 20)).starFreeSince).toBeNull()
    expect(track([], hot, at(4))).toEqual({ starFreeSince: iso(at(2)), cleanRecordAt: null })
    expect(track([], hot, at(6)).cleanRecordAt).toBe(iso(at(5)))
  })
})

describe('speedrunner', () => {
  it('needs three missions before noon on the same day', () => {
    const morning = [done(at(2, 8)), done(at(2, 11, 59))]
    expect(speedrunnerAt(morning)).toBeNull()
    expect(speedrunnerAt([...morning, done(at(2, 12))])).toBeNull()
    expect(speedrunnerAt([...morning, done(at(3, 9))])).toBeNull()
    expect(speedrunnerAt([...morning, done(at(2, 9))])).toBe(iso(at(2, 11, 59)))
  })
})

describe('city legend', () => {
  it('is dated by the mission that crossed $10,000', () => {
    const missions = [done(at(5), { rewardCash: 4000 }), done(at(3), { rewardCash: 6000 })]
    expect(legendAt(missions, 9999, at(9))).toBeNull()
    expect(legendAt(missions, 10_000, at(9))).toBe(iso(at(5)))
    expect(legendAt([], 10_000, at(9))).toBe(iso(at(9)))
  })
})

describe('unlocking', () => {
  it('reports each achievement once and never takes it back', () => {
    const first = unlock({}, [], 10_000, iso(at(4)), at(9))
    expect(first.unlocked).toEqual(['clean', 'legend'])
    const again = unlock(first.achievements, [], 0, null, at(10))
    expect(again.unlocked).toEqual([])
    expect(again.achievements).toBe(first.achievements)
  })

  it('shows progress for today, capped at the goal', () => {
    const missions = [done(at(16, 9)), done(at(16, 13)), done(at(15, 9))]
    const p = player({ cash: 12_000, starFreeSince: iso(at(15)) })
    expect(achievementProgress(missions, p, at(16, 18))).toEqual({
      clean: { value: 1.25, goal: 3 },
      speedrunner: { value: 1, goal: 3 },
      legend: { value: 10_000, goal: 10_000 },
    })
  })
})

describe('stats', () => {
  const now = at(16, 17)

  it('starts weeks on Monday', () => {
    expect(weekStart(now)).toBe(at(14, 0))
    expect(weekStart(at(20, 23))).toBe(at(14, 0))
    expect(weekStart(at(21, 0))).toBe(at(21, 0))
    expect(weekStart(now, -1)).toBe(at(7, 0))
  })

  it('counts each mission once, late ones in the week of the deadline', () => {
    const missions = [
      done(at(15), { dueAt: iso(at(15)) }), // Exactly at the deadline is on time.
      done(at(15), { dueAt: iso(at(9)) }),
      mission({ status: 'overdue', dueAt: iso(at(16, 16)) }),
      mission({ dueAt: iso(at(17)) }),
      done(new Date(2026, 8, 1).getTime()),
    ]
    expect(weeklyStats(missions, now, 2)).toEqual([
      { start: at(7, 0), onTime: 0, late: 1 },
      { start: at(14, 0), onTime: 1, late: 1 },
    ])
    expect(onTimeRate(missions, now)).toEqual({ onTime: 2, total: 4, percent: 50 })
  })

  it('has no rate without history, and never rounds up to 100%', () => {
    expect(onTimeRate([mission()], now).percent).toBeNull()
    const many = Array.from({ length: 299 }, () => done(at(2)))
    expect(onTimeRate([...many, done(at(3), { dueAt: iso(at(2)) })], now).percent).toBe(99)
  })

  it('ranks finished missions by category', () => {
    const missions = [done(at(2)), done(at(2), { category: 'study' }), done(at(3), { category: 'study' }), mission()]
    const counts = completedByCategory(missions)
    expect(counts.slice(0, 2)).toEqual([
      { category: 'study', count: 2 },
      { category: 'work', count: 1 },
    ])
    expect(counts).toHaveLength(5)
  })
})

describe('saved data', () => {
  it('keeps missions and balance when upgrading from version 1', () => {
    const { starFreeSince: _, ...old } = player({ cash: 450 })
    const missions = [mission()]
    expect(migrateHud({ missions, player: old }, 1)).toEqual({
      missions,
      player: player({ cash: 450 }),
      achievements: {},
      places: [],
    })
  })

  it('adds places to version 2 without touching achievements', () => {
    const v2 = { missions: [mission()], player: player(), achievements: { legend: iso(at(2)) } }
    expect(migrateHud(v2, 2)).toEqual({ ...v2, places: [] })
    expect(migrateHud({ ...v2, places: ['kept'] }, 3)).toEqual({ ...v2, places: ['kept'] })
  })

  it('opens a demo whose numbers agree with each other', () => {
    const start = demoStart()
    const demo = buildDemo(start, 'en')
    const earned = demo.missions.filter((m) => m.completedAt).reduce((sum, m) => sum + m.rewardCash, 0)
    expect(earned).toBe(demo.player.cash)
    expect(dayStreak(demo.missions, start)).toBe(5)
    expect(demo.achievements.speedrunner).toBe(speedrunnerAt(demo.missions))
    expect(unlock(demo.achievements, demo.missions, demo.player.cash, null, start).unlocked).toEqual([])
    expect(onTimeRate(demo.missions, start).percent).toBe(80)
  })
})
