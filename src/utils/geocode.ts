import type { LngLat } from '../types/hud'

export interface Spot extends LngLat {
  name: string
  address: string
}

interface Feature {
  properties: Partial<Record<'name' | 'street' | 'housenumber' | 'district' | 'city' | 'state', string>>
  geometry: { coordinates: [number, number] }
}

/** Stops are named after the places they serve and would crowd them out. */
const SKIP = ['!highway:bus_stop', '!highway:platform', '!public_transport']

/** The base only says which city to prefer, so it is rounded to about 10 km. */
export function searchUrl(query: string, near: LngLat) {
  const params = new URLSearchParams({
    q: query,
    limit: '4',
    lat: near.lat.toFixed(1),
    lon: near.lng.toFixed(1),
  })
  for (const tag of SKIP) params.append('osm_tag', tag)
  return `https://photon.komoot.io/api/?${params}`
}

export function readSpots(features: Feature[]): Spot[] {
  const spots = features.map(({ properties: p, geometry }) => {
    const street = [p.street, p.housenumber].filter(Boolean).join(', ')
    const area = [p.district, p.city, p.state].filter((v, i, all) => v && all.indexOf(v) === i)
    const [lng, lat] = geometry.coordinates
    return {
      name: p.name ?? street,
      address: [p.name && street, ...area].filter(Boolean).join(', '),
      lng,
      lat,
    }
  })
  return spots.filter(
    (s, i) => s.name && spots.findIndex((o) => o.name === s.name && o.address === s.address) === i,
  )
}

/** Looks a place up by name or address. An empty list also covers a service that is down. */
export async function findSpots(query: string, near: LngLat): Promise<Spot[]> {
  try {
    const response = await fetch(searchUrl(query, near), { signal: AbortSignal.timeout(8000) })
    if (!response.ok) return []
    return readSpots(((await response.json()) as { features: Feature[] }).features)
  } catch {
    return []
  }
}
