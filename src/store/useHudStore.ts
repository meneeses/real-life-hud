import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import type { BaseSource, LngLat, Mission, MissionDraft, Place, PlaceDraft, PlayerState } from '../types/hud'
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
  /** Returns the missions that just became overdue. */
  tickOverdue: () => Mission[]
  setBase: (base: LngLat, source: BaseSource) => void
  addPlace: (draft: PlaceDraft) => Place
  updatePlace: (id: string, draft: PlaceDraft) => void
  /** Keeps the place's missions as loose points; returns what `restorePlace` needs. */
  deletePlace: (id: string) => DeletedPlace | null
  restorePlace: (deleted: DeletedPlace) => void
  replaceAll: (data: Partial<HudData>) => void
}

export const HUD_STORAGE_KEY = 'hud-da-vida-real'

const newPlayer = (): PlayerState => ({
  cash: 0,
  xp: 0,
  residualHeat: 0,
  cleanSince: null,
  base: cityFromTimeZone(),
  baseSource: 'timezone',
})

export const useHudStore = create<HudStore>()(
  persist(
    (set, get) => ({
      missions: [],
      player: newPlayer(),
      places: [],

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

      tickOverdue: () => {
        const state = get()
        const next = tick(state.missions, state.player, now())
        if (next.missions !== state.missions || next.player !== state.player) {
          set({ missions: next.missions, player: next.player })
        }
        return next.newlyOverdue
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
      version: 1,
      storage: createJSONStorage(() => hudStorage),
      partialize: ({ missions, player, places }) => ({ missions, player, places }),
    },
  ),
)
