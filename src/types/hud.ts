export type MissionCategory = 'work' | 'tech' | 'health' | 'study' | 'errand'
export type MissionStatus = 'active' | 'overdue' | 'completed'
export type ThemeId = 'vice-neon' | 'west-coast' | 'classic-2004'
export type Lang = 'en' | 'pt'
export type View = 'map' | 'missions' | 'achievements' | 'stats'

export interface LngLat {
  lng: number
  lat: number
}

/** `base` missions have no address: they hold an orbit slot around the player's base. */
export type MissionLocation = ({ type: 'geo' } & LngLat) | { type: 'base'; slot: number }

export interface Mission {
  id: string
  title: string
  notes?: string
  category: MissionCategory
  /** ISO timestamp */
  dueAt: string
  rewardCash: number
  rewardXp: number
  /** Stars added while the mission is overdue. */
  wantedImpact: number
  /** Bonus: residual stars removed when the mission is completed. */
  wantedRelief?: number
  status: MissionStatus
  location: MissionLocation
  createdAt: string
  completedAt?: string
}

export type MissionDraft = Pick<
  Mission,
  'title' | 'notes' | 'category' | 'dueAt' | 'rewardCash' | 'rewardXp' | 'wantedRelief'
> & { location: { type: 'base' } | ({ type: 'geo' } & LngLat) }

export type AchievementId = 'clean' | 'speedrunner' | 'legend'
/** When each one was unlocked (ISO). Missing means still locked. */
export type Achievements = Partial<Record<AchievementId, string>>

export type BaseSource = 'timezone' | 'gps' | 'manual'

export interface PlayerState {
  cash: number
  xp: number
  /** Stars left behind by overdue missions that were deleted instead of finished. */
  residualHeat: number
  /** When the current spell without overdue missions began (ISO), or null. */
  cleanSince: string | null
  /** When the current stretch without any wanted star began (ISO), or null. */
  starFreeSince: string | null
  base: LngLat
  baseSource: BaseSource
}
