import { CATEGORIES } from '../config/categories'
import type { MissionCategory } from '../types/hud'

export function CategoryIcon({ category, size }: { category: MissionCategory; size: number }) {
  const { icon: Icon } = CATEGORIES[category]
  // Lucide draws the dumbbell diagonally; level it.
  return (
    <Icon
      size={size}
      strokeWidth={1.8}
      className={category === 'health' ? 'rotate-45' : undefined}
      aria-hidden
    />
  )
}
