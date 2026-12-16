import { BriefcaseBusiness, Dumbbell, Laptop, MapPin, Zap, type LucideIcon } from 'lucide-react'
import type { MissionCategory } from '../types/hud'

export const CATEGORIES: Record<MissionCategory, { icon: LucideIcon; color: string }> = {
  work: { icon: BriefcaseBusiness, color: '#f58438' },
  tech: { icon: Laptop, color: '#35c9e8' },
  health: { icon: Dumbbell, color: '#3ccf74' },
  study: { icon: Zap, color: '#f6d743' },
  errand: { icon: MapPin, color: '#c98bf5' },
}

export const CATEGORY_IDS = Object.keys(CATEGORIES) as MissionCategory[]

export const REWARDS = {
  quick: { cash: 120, xp: 40 },
  standard: { cash: 200, xp: 70 },
  major: { cash: 350, xp: 120 },
}
export type RewardSize = keyof typeof REWARDS
