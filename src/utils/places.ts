import type { Mission, Place } from '../types/hud'

export const isAt = (placeId: string) => (m: Mission) =>
  m.location.type === 'place' && m.location.placeId === placeId

/** Open missions at a place, next deadline first. */
export const openAt = (missions: Mission[], placeId: string) =>
  missions
    .filter((m) => m.status !== 'completed' && isAt(placeId)(m))
    .sort((a, b) => a.dueAt.localeCompare(b.dueAt))

/** Deleting a place never deletes its missions: they stay at the same spot as loose points. */
export function releaseMissions(missions: Mission[], place: Place): Mission[] {
  return missions.map((m) =>
    isAt(place.id)(m) ? { ...m, location: { type: 'geo', ...place.location } } : m,
  )
}

export interface MissionGroup {
  key: string
  place?: Place
  missions: Mission[]
}

/** One group per place, then missions at the base, then loose points. Order inside is kept. */
export function groupByPlace(missions: Mission[], places: Place[]): MissionGroup[] {
  return [
    ...places.map((place) => ({ key: place.id, place, missions: missions.filter(isAt(place.id)) })),
    { key: 'base', missions: missions.filter((m) => m.location.type === 'base') },
    { key: 'geo', missions: missions.filter((m) => m.location.type === 'geo') },
  ]
}
