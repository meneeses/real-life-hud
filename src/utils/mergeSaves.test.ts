import { describe, expect, it } from 'vitest'
import type { HudData } from '../store/useHudStore'
import type { Mission } from '../types/hud'
import { PHILADELPHIA } from './location'
import { canonical, guestBase, mergeSaves } from './mergeSaves'

const mission = (id: string, patch: Partial<Mission> = {}): Mission => ({
  id,
  title: id,
  category: 'work',
  dueAt: '2026-12-30T12:00:00.000Z',
  rewardCash: 100,
  rewardXp: 10,
  wantedImpact: 1,
  status: 'active',
  location: { type: 'geo', lng: 1, lat: 1 },
  createdAt: '2026-12-01T12:00:00.000Z',
  ...patch,
})
const done = (id: string, completedAt = '2026-12-10T12:00:00.000Z') =>
  mission(id, { status: 'completed', completedAt })
const save = (patch: Partial<HudData> = {}, player: Partial<HudData['player']> = {}): HudData => ({
  missions: [],
  places: [],
  achievements: {},
  ...patch,
  player: {
    cash: 0,
    xp: 0,
    residualHeat: 0,
    cleanSince: null,
    starFreeSince: null,
    base: PHILADELPHIA,
    baseSource: 'manual',
    ...player,
  },
})
const ids = (data: HudData) => data.missions.map((m) => m.id).sort()

describe('mergeSaves', () => {
  it('takes the cloud as it is when this device changed nothing', () => {
    const base = save({ missions: [mission('a'), mission('b')] }, { cash: 50 })
    const remote = save({ missions: [done('a'), mission('c')] }, { cash: 150, xp: 10 })
    expect(canonical(mergeSaves(base, base, remote))).toBe(canonical(remote))
    expect(canonical(mergeSaves(base, remote, base))).toBe(canonical(remote))
  })

  it('keeps what both devices added and holds deletions', () => {
    const base = save({ missions: [mission('old'), mission('gone')] })
    const local = save({ missions: [mission('old'), mission('phone')] })
    const remote = save({ missions: [mission('old'), mission('gone'), mission('laptop')] })
    expect(ids(mergeSaves(base, local, remote))).toEqual(['laptop', 'old', 'phone'])
  })

  it('keeps a mission that was deleted on one device and edited on the other', () => {
    const base = save({ missions: [mission('a')] })
    const remote = save({ missions: [mission('a', { title: 'New title' })] })
    expect(mergeSaves(base, save(), remote).missions[0].title).toBe('New title')
  })

  it('adds up earnings and pays a mission finished on both devices once', () => {
    const base = save({ missions: [mission('a'), mission('b')] }, { cash: 1000, xp: 100 })
    const local = save({ missions: [done('a'), done('b')] }, { cash: 1200, xp: 120 })
    const remote = save({ missions: [done('a'), mission('b'), done('c')] }, { cash: 1200, xp: 120 })
    const merged = mergeSaves(base, local, remote)
    expect(merged.player).toMatchObject({ cash: 1300, xp: 130 })
    expect(merged.missions.every((m) => m.status === 'completed')).toBe(true)
  })

  it('never reopens a finished mission because of an edit elsewhere', () => {
    const base = save({ missions: [mission('a')] })
    const local = save({ missions: [mission('a', { title: 'Edited' })] })
    const merged = mergeSaves(base, local, save({ missions: [done('a')] }, { cash: 100 }))
    expect(merged.missions[0].status).toBe('completed')
    expect(merged.player.cash).toBe(100)
  })

  it('adds a guest game to an account and keeps the base the player chose', () => {
    const lisbon = { lng: -9.14, lat: 38.72 }
    const guest = save({ missions: [done('g')] }, { cash: 100, xp: 10, baseSource: 'timezone' })
    const account = save({ missions: [done('x')] }, { cash: 500, xp: 60, base: lisbon, baseSource: 'gps' })
    const merged = mergeSaves(guestBase(guest), guest, account)
    expect(ids(merged)).toEqual(['g', 'x'])
    expect(merged.player).toMatchObject({ cash: 600, xp: 70, base: lisbon, baseSource: 'gps' })
  })

  it('gives missions around the base a spot each', () => {
    const at = (slot: number) => ({ location: { type: 'base' as const, slot } })
    const local = save({ missions: [mission('a', at(0)), mission('b', at(1))] })
    const remote = save({ missions: [mission('c', at(0)), mission('d', at(1))] })
    const slots = mergeSaves(save(), local, remote).missions.map(
      (m) => m.location.type === 'base' && m.location.slot,
    )
    expect(new Set(slots).size).toBe(4)
  })

  it('keeps a deleted place that got a new mission on another device', () => {
    const gym = { id: 'gym', kind: 'gym' as const, name: 'Gym', location: PHILADELPHIA }
    const base = save({ places: [gym] })
    const remote = save({ places: [gym], missions: [mission('a', { location: { type: 'place', placeId: 'gym' } })] })
    expect(mergeSaves(base, save(), remote).places).toEqual([gym])
  })

  it('keeps the earliest date of each achievement', () => {
    const local = save({ achievements: { clean: '2026-12-09', legend: '2026-12-11' } })
    const remote = save({ achievements: { clean: '2026-12-05' } })
    expect(mergeSaves(save(), local, remote).achievements).toEqual({ clean: '2026-12-05', legend: '2026-12-11' })
  })
})
