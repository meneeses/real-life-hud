import { PLACE_KINDS } from '../config/places'
import type { PlaceKind } from '../types/hud'

export function PlaceIcon({ kind, size }: { kind: PlaceKind; size: number }) {
  const { icon: Icon } = PLACE_KINDS[kind]
  // Lucide draws the dumbbell diagonally; level it.
  return (
    <Icon
      size={size}
      strokeWidth={1.9}
      className={kind === 'gym' ? 'rotate-45' : undefined}
      aria-hidden
    />
  )
}
