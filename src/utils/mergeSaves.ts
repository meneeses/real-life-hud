import type { HudData } from '../store/useHudStore'
import type { Mission, Place } from '../types/hud'
import { freeSlot } from './baseOrbit'
import { MAX_STARS } from './wantedEngine'

/** JSON with sorted keys: the database does not keep their order. */
export const canonical = (value: unknown): string =>
  JSON.stringify(value, (_, v: unknown) =>
    v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1)))
      : v,
  ) ?? ''

const same = (a: unknown, b: unknown) => canonical(a) === canonical(b)

/** Takes whichever side changed. When both did, this device wins. */
const pick = <T>(base: T, local: T, remote: T) => (same(local, base) ? remote : local)

function mergeLists<T extends { id: string }>(
  base: T[],
  local: T[],
  remote: T[],
  settle: (local: T, remote: T) => T | null,
) {
  const find = (list: T[]) => new Map(list.map((item) => [item.id, item]))
  const [before, here, there] = [find(base), find(local), find(remote)]
  return [...new Set([...here.keys(), ...there.keys()])].flatMap((id) => {
    const [b, l, r] = [before.get(id), here.get(id), there.get(id)]
    if (l && r) return [settle(l, r) ?? pick(b, l, r)!]
    // Only one side has it. It is new there, or the other side deleted it: a deletion holds
    // unless the item was changed in the meantime.
    const kept = (l ?? r)!
    return b && same(kept, b) ? [] : [kept]
  })
}

/** What a player without an account starts from, so that everything they did counts as new. */
export const guestBase = (local: HudData): HudData => ({
  missions: [],
  places: [],
  achievements: {},
  player: {
    ...local.player,
    cash: 0,
    xp: 0,
    residualHeat: 0,
    cleanSince: null,
    starFreeSince: null,
  },
})

/** Joins two saves that moved on separately from `base`, the last one both agreed on. */
export function mergeSaves(base: HudData, local: HudData, remote: HudData): HudData {
  let missions = mergeLists<Mission>(base.missions, local.missions, remote.missions, (l, r) => {
    if (l.status === 'completed') return r.status === 'completed' && r.completedAt! < l.completedAt! ? r : l
    return r.status === 'completed' ? r : null
  })
  const places = mergeLists<Place>(base.places, local.places, remote.places, () => null)

  // One side deleted a place while the other put a mission there: the place stays.
  for (const { location } of missions) {
    if (location.type !== 'place' || places.some((p) => p.id === location.placeId)) continue
    const lost = [...local.places, ...remote.places].find((p) => p.id === location.placeId)
    if (lost) places.push(lost)
  }

  // Both sides may have filled the same spot around the base.
  const settled: Mission[] = []
  for (const m of missions) {
    const { location } = m
    const taken =
      location.type === 'base' &&
      m.status !== 'completed' &&
      settled.some(
        (o) =>
          o.status !== 'completed' && o.location.type === 'base' && o.location.slot === location.slot,
      )
    settled.push(taken ? { ...m, location: { type: 'base', slot: freeSlot(missions) } } : m)
    if (taken) missions = missions.map((o) => (o === m ? settled.at(-1)! : o))
  }

  // Cash and XP add up what each side earned. A mission finished on both pays once.
  const completedIn = (data: HudData) =>
    new Map(data.missions.filter((m) => m.status === 'completed').map((m) => [m.id, m]))
  const [paid, here, there] = [completedIn(base), completedIn(local), completedIn(remote)]
  const twice = [...here.values()].filter((m) => there.has(m.id) && !paid.has(m.id))
  const earned = (key: 'cash' | 'xp', reward: 'rewardCash' | 'rewardXp') =>
    local.player[key] +
    remote.player[key] -
    base.player[key] -
    twice.reduce((sum, m) => sum + Math.min(m[reward], there.get(m.id)![reward]), 0)

  // A base the player chose beats one guessed from the time zone.
  const guessed = (data: HudData) => data.player.baseSource === 'timezone'
  const home =
    guessed(local) !== guessed(remote)
      ? guessed(local)
        ? remote
        : local
      : pick(base.player.base, local.player.base, remote.player.base) === local.player.base
        ? local
        : remote

  return {
    missions: settled,
    places,
    achievements: Object.fromEntries(
      (['clean', 'speedrunner', 'legend'] as const).flatMap((id) => {
        const dates = [local.achievements[id], remote.achievements[id]].filter((d) => d !== undefined)
        return dates.length ? [[id, dates.sort()[0]]] : []
      }),
    ),
    player: {
      cash: earned('cash', 'rewardCash'),
      xp: earned('xp', 'rewardXp'),
      residualHeat: Math.min(
        MAX_STARS,
        Math.max(
          0,
          local.player.residualHeat + remote.player.residualHeat - base.player.residualHeat,
        ),
      ),
      cleanSince: pick(base.player.cleanSince, local.player.cleanSince, remote.player.cleanSince),
      starFreeSince: pick(
        base.player.starFreeSince,
        local.player.starFreeSince,
        remote.player.starFreeSince,
      ),
      base: home.player.base,
      baseSource: home.player.baseSource,
    },
  }
}
