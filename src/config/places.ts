import {
  BriefcaseBusiness,
  Dumbbell,
  GraduationCap,
  HeartPulse,
  House,
  MapPin,
  ShoppingCart,
  type LucideIcon,
} from 'lucide-react'
import type { MissionCategory, PlaceKind } from '../types/hud'

interface KindConfig {
  icon: LucideIcon
  color: string
  /** What a mission created at the place starts with. */
  category: MissionCategory
}

export const PLACE_KINDS: Record<PlaceKind, KindConfig> = {
  home: { icon: House, color: '#7aa2ff', category: 'errand' },
  work: { icon: BriefcaseBusiness, color: '#f58438', category: 'work' },
  gym: { icon: Dumbbell, color: '#3ccf74', category: 'health' },
  study: { icon: GraduationCap, color: '#f6d743', category: 'study' },
  shop: { icon: ShoppingCart, color: '#c98bf5', category: 'errand' },
  health: { icon: HeartPulse, color: '#ff7d8f', category: 'health' },
  other: { icon: MapPin, color: '#35c9e8', category: 'errand' },
}

export const PLACE_KIND_IDS = Object.keys(PLACE_KINDS) as PlaceKind[]
