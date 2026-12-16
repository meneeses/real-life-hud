import type { FilterSpecification, StyleSpecification } from 'maplibre-gl'
import type { MapPalette } from './themes'

export const MAP_ZOOM = 13.5
/** North is up, except in the demo, which is framed to match the original mockup. */
export const DEMO_BEARING = -60
export const mapBearing = (demo: boolean) => (demo ? DEMO_BEARING : 0)
export const MINIMAP_ZOOM = 14.6

const roads = (...classes: string[]): FilterSpecification => [
  'all',
  ['match', ['geometry-type'], ['LineString', 'MultiLineString'], true, false],
  ['match', ['get', 'class'], classes, true, false],
]

const width = (z11: number, z14: number, z17: number) =>
  ['interpolate', ['exponential', 1.5], ['zoom'], 11, z11, 14, z14, 17, z17] as never

const round = { 'line-cap': 'round', 'line-join': 'round' } as const
const source = 'omt'

export function buildMapStyle(c: MapPalette): StyleSpecification {
  return {
    version: 8,
    sources: { [source]: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' } },
    layers: [
      { id: 'land', type: 'background', paint: { 'background-color': c.land } },
      {
        id: 'green',
        type: 'fill',
        source,
        'source-layer': 'landcover',
        filter: ['match', ['get', 'class'], ['wood', 'grass'], true, false],
        paint: { 'fill-color': c.park, 'fill-opacity': 0.75 },
      },
      {
        id: 'cemetery',
        type: 'fill',
        source,
        'source-layer': 'landuse',
        filter: ['match', ['get', 'class'], ['cemetery', 'pitch', 'stadium'], true, false],
        paint: { 'fill-color': c.park, 'fill-opacity': 0.75 },
      },
      {
        id: 'water',
        type: 'fill',
        source,
        'source-layer': 'water',
        filter: ['!=', ['get', 'brunnel'], 'tunnel'],
        paint: { 'fill-color': c.water },
      },
      {
        id: 'waterway',
        type: 'line',
        source,
        'source-layer': 'waterway',
        filter: ['!=', ['get', 'brunnel'], 'tunnel'],
        paint: { 'line-color': c.water, 'line-width': width(0.6, 2, 6) },
      },
      {
        id: 'building',
        type: 'fill',
        source,
        'source-layer': 'building',
        minzoom: 14,
        paint: { 'fill-color': c.building },
      },
      {
        id: 'road-minor',
        type: 'line',
        source,
        'source-layer': 'transportation',
        filter: roads('minor'),
        minzoom: 11.5,
        layout: round,
        paint: { 'line-color': c.minor, 'line-width': width(0.4, 1.5, 9) },
      },
      {
        id: 'road-major',
        type: 'line',
        source,
        'source-layer': 'transportation',
        filter: roads('primary', 'secondary', 'tertiary'),
        layout: round,
        paint: { 'line-color': c.major, 'line-width': width(0.8, 2.6, 13) },
      },
      {
        id: 'road-highway-case',
        type: 'line',
        source,
        'source-layer': 'transportation',
        filter: roads('motorway', 'trunk'),
        layout: round,
        paint: { 'line-color': c.land, 'line-width': width(2.2, 5.4, 20) },
      },
      {
        id: 'road-highway',
        type: 'line',
        source,
        'source-layer': 'transportation',
        filter: roads('motorway', 'trunk'),
        layout: round,
        paint: { 'line-color': c.highway, 'line-width': width(1.2, 3.2, 15) },
      },
    ],
  }
}
