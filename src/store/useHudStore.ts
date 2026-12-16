import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import type {
  AchievementId,
  Achievements,
  BaseSource,
  LngLat,
  Mission,
  MissionDraft,
  PlayerState,
} from '../types/hud'
import { trackStarFree, unlock } from '../utils/achievements'
import { freeSlot } from '../utils/baseOrbit'
import { now } from '../utils/clock'
import { cityFromTimeZone } from '../utils/location'
import { complete, remove, tick, type CompletionResult } from '../utils/wantedEngine'
import { hudStorage } from './storage'

export interface HudData {
  missions: Mission[]
  player: PlayerState
  achievements: Achievements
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
  replaceAll: (data: HudData) => void
}

export const HUD_STORAGE_KEY = 'hud-da-vida-real'

const newPlayer = (): PlayerState => ({
  cash: 0,
  xp: 0,
  residualHeat: 0,
  cleanSince: null,
  starFreeSince: null,
  base: cityFromTimeZone(),
  baseSource: 'timezone',
})

/** Brings data saved by older versions up to date. */
export function migrateHud(saved: unknown, version: number): HudData {
  const data = saved as HudData
  if (version >= 2) return data
  // v2: achievements. Past star-free days were never recorded, so that count starts at the next
  // tick; the other two are worked out from the mission history.
  return { ...data, player: { ...data.player, starFreeSince: null }, achievements: {} }
}

export const useHudStore = create<HudStore>()(
  persist(
    (set, get) => ({
      missions: [],
      player: newPlayer(),
      achievements: {},

      addMission: (draft) => {
        const { missions } = get()
        const mission: Mission = {
          ...draft,
          id: crypto.randomUUID(),
          wantedImpact: 1,
          status: 'active',
          createdAt: new Date(now()).toISOString(),
          location:
            draft.location.type === 'geo'
              ? draft.location
              : { type: 'base', slot: freeSlot(missions) },
        }
        set({ missions: [...missions, mission] })
        return mission
      },

      updateMission: (id, draft) =>
        set(({ missions }) => ({
          missions: missions.map((m) => {
            if (m.id !== id) return m
            const location =
              draft.location.type === 'geo'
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

      replaceAll: ({ missions, player, achievements }) => set({ missions, player, achievements }),
    }),
    {
      name: HUD_STORAGE_KEY,
      version: 2,
      migrate: (saved, version) => migrateHud(saved, version) as HudStore,
      storage: createJSONStorage(() => hudStorage),
      partialize: ({ missions, player, achievements }) => ({ missions, player, achievements }),
    },
  ),
)
