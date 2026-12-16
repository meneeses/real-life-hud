import type { LngLat, Mission, Place } from '../types/hud'

const GOLDEN_ANGLE = 137.508
const SPACING_M = 450
const METERS_PER_DEGREE = 111_320

/**
 * Missions without an address sit on a golden-angle spiral around the base.
 * A slot is stored with each mission, so blips never overlap and never jump
 * when another mission is finished.
 */
export function orbitPosition(base: LngLat, slot: number): LngLat {
  const radius = SPACING_M * Math.sqrt(slot + 1)
  const angle = ((slot * GOLDEN_ANGLE + 60) * Math.PI) / 180
  return {
    lng:
      base.lng +
      (radius * Math.cos(angle)) / (METERS_PER_DEGREE * Math.cos((base.lat * Math.PI) / 180)),
    lat: base.lat + (radius * Math.sin(angle)) / METERS_PER_DEGREE,
  }
}

export function freeSlot(missions: Mission[]) {
  const used = new Set(
    missions.flatMap((m) =>
      m.status !== 'completed' && m.location.type === 'base' ? [m.location.slot] : [],
    ),
  )
  let slot = 0
  while (used.has(slot)) slot++
  return slot
}

export function missionPosition(m: Mission, base: LngLat, places: Place[]): LngLat {
  const at = m.location
  if (at.type === 'geo') return { lng: at.lng, lat: at.lat }
  if (at.type === 'base') return orbitPosition(base, at.slot)
  return places.find((p) => p.id === at.placeId)?.location ?? base
}
