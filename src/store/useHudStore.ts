import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import type {
  AchievementId,
  Achievements,
  BaseSource,
  LngLat,
  Mission,
  MissionDraft,
  Place,
  PlaceDraft,
  PlayerState,
} from '../types/hud'
import { trackStarFree, unlock } from '../utils/achievements'
import { freeSlot } from '../utils/baseOrbit'
import { now } from '../utils/clock'
import { cityFromTimeZone } from '../utils/location'
import { isAt, releaseMissions } from '../utils/places'
import { complete, remove, tick, type CompletionResult } from '../utils/wantedEngine'
import { hudStorage } from './storage'

export interface HudData {
  missions: Mission[]
  player: PlayerState
  places: Place[]
  achievements: Achievements
}

export interface DeletedPlace {
  place: Place
  missionIds: string[]
}

interface HudStore extends HudData {
  addMission: (draft: MissionDraft) => Mission
  updateMission: (id: string, draft: MissionDraft) => void
  completeMission: (id: string) => CompletionResult | null
  deleteMission: (id: string) => Mission | null
  /** Undoes a deletion, including the heat it left behind. */
  restoreMission: (mission: Mission) => void
  /** Catches up with the clock. Returns what just became overdue and what was just unlocked. */
  tick: () => { late: Mission[]; unlocked: AchievementId[] }
  setBase: (base: LngLat, source: BaseSource) => void
  addPlace: (draft: PlaceDraft) => Place
  updatePlace: (id: string, draft: PlaceDraft) => void
  /** Keeps the place's missions as loose points; returns what `restorePlace` needs. */
  deletePlace: (id: string) => DeletedPlace | null
  restorePlace: (deleted: DeletedPlace) => void
  replaceAll: (data: Partial<HudData>) => void
}

export const HUD_STORAGE_KEY = 'hud-da-vida-real'
/** Raise it with a step in `migrateHud` whenever the saved shape changes. */
export const HUD_VERSION = 4

const newPlayer = (): PlayerState => ({
  cash: 0,
  xp: 0,
  residualHeat: 0,
  cleanSince: null,
  starFreeSince: null,
  base: cityFromTimeZone(),
  baseSource: 'timezone',
})

export const freshHud = (): HudData => ({
  missions: [],
  player: newPlayer(),
  places: [],
  achievements: {},
})

const toData = ({ missions, player, places, achievements }: HudData): HudData => ({
  missions,
  player,
  places,
  achievements,
})

/** Just the saved part of the store. */
export const hudData = () => toData(useHudStore.getState())

/** Brings data saved by older versions up to date. */
export function migrateHud(saved: unknown, version: number): HudData {
  let data = saved as HudData
  // v2: achievements. Past star-free days were never recorded, so that count starts at the next
  // tick; the other two are worked out from the mission history.
  if (version < 2) {
    data = { ...data, player: { ...data.player, starFreeSince: null }, achievements: {} }
  }
  // v3: places.
  if (version < 3) data = { ...data, places: [] }
  // v4: the "health" kind of place. Nothing to convert, but older tabs can't draw it.
  return data
}

export const useHudStore = create<HudStore>()(
  persist(
    (set, get) => ({
      ...freshHud(),

      addMission: (draft) => {
        const { missions } = get()
        const mission: Mission = {
          ...draft,
          id: crypto.randomUUID(),
          wantedImpact: 1,
          status: 'active',
          createdAt: new Date(now()).toISOString(),
          location:
            draft.location.type === 'base'
              ? { type: 'base', slot: freeSlot(missions) }
              : draft.location,
        }
        set({ missions: [...missions, mission] })
        return mission
      },

      updateMission: (id, draft) =>
        set(({ missions }) => ({
          missions: missions.map((m) => {
            if (m.id !== id) return m
            const location =
              draft.location.type !== 'base'
                ? draft.location
                : m.location.type === 'base'
                  ? m.location
                  : { type: 'base' as const, slot: freeSlot(missions) }
            const status =
              m.status === 'overdue' && Date.parse(draft.dueAt) >= now() ? 'active' : m.status
            return { ...m, ...draft, location, status }
          }),
        })),

      completeMission: (id) => {
        const { missions, player } = get()
        const outcome = complete(missions, player, id, now())
        if (!outcome) return null
        set({ missions: outcome.missions, player: outcome.player })
        return outcome.result
      },

      deleteMission: (id) => {
        const { missions, player } = get()
        const target = missions.find((m) => m.id === id) ?? null
        if (target) set(remove(missions, player, id))
        return target
      },

      restoreMission: (mission) =>
        set(({ missions, player }) => {
          if (missions.some((m) => m.id === mission.id)) return {}
          const heat = mission.status === 'overdue' ? mission.wantedImpact : 0
          return {
            missions: [...missions, mission],
            player: { ...player, residualHeat: Math.max(0, player.residualHeat - heat) },
          }
        }),

      tick: () => {
        const state = get()
        const time = now()
        const next = tick(state.missions, state.player, time)
        const { starFreeSince, cleanRecordAt } = trackStarFree(state.player, next, time)
        const player =
          starFreeSince === next.player.starFreeSince
            ? next.player
            : { ...next.player, starFreeSince }
        const { achievements, unlocked } = unlock(
          state.achievements,
          next.missions,
          player.cash,
          cleanRecordAt,
          time,
        )
        if (next.missions !== state.missions || player !== state.player || unlocked.length) {
          set({ missions: next.missions, player, achievements })
        }
        return { late: next.newlyOverdue, unlocked }
      },

      setBase: (base, baseSource) =>
        set(({ player }) => ({ player: { ...player, base, baseSource } })),

      addPlace: (draft) => {
        const place = { ...draft, id: crypto.randomUUID() }
        set(({ places }) => ({ places: [...places, place] }))
        return place
      },

      updatePlace: (id, draft) =>
        set(({ places }) => ({ places: places.map((p) => (p.id === id ? { ...draft, id } : p)) })),

      deletePlace: (id) => {
        const { missions, places } = get()
        const place = places.find((p) => p.id === id)
        if (!place) return null
        set({ places: places.filter((p) => p !== place), missions: releaseMissions(missions, place) })
        return { place, missionIds: missions.filter(isAt(id)).map((m) => m.id) }
      },

      restorePlace: ({ place, missionIds }) =>
        set(({ missions, places }) => ({
          places: [...places, place],
          missions: missions.map((m) =>
            missionIds.includes(m.id) ? { ...m, location: { type: 'place', placeId: place.id } } : m,
          ),
        })),

      replaceAll: (data) => set(data),
    }),
    {
      name: HUD_STORAGE_KEY,
      version: HUD_VERSION,
      migrate: (saved, version) => migrateHud(saved, version) as HudStore,
      storage: createJSONStorage(() => hudStorage),
      partialize: (state: HudStore) => toData(state),
    },
  ),
)
