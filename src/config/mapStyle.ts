import type { FilterSpecification, LayerSpecification, StyleSpecification } from 'maplibre-gl'
import type { Lang } from '../types/hud'
import type { MapPalette } from './themes'

export const MAP_ZOOM = 13.5
/** North is up, except in the demo, which is framed to match the original mockup. */
export const DEMO_BEARING = -60
export const mapBearing = (demo: boolean) => (demo ? DEMO_BEARING : 0)
export const MINIMAP_ZOOM = 14.6
/** Below this the view is a region or the world, not a city. */
export const FAR_ZOOM = 9
/** The zoom at which the whole globe fits a viewport. */
export const globeZoom = (width: number, height: number) =>
  Math.log2((Math.min(width, height) * 0.8 * Math.PI) / 512)

const roads = (...classes: string[]): FilterSpecification => [
  'all',
  ['match', ['geometry-type'], ['LineString', 'MultiLineString'], true, false],
  ['match', ['get', 'class'], classes, true, false],
]

const width = (z11: number, z14: number, z17: number) =>
  ['interpolate', ['exponential', 1.5], ['zoom'], 5, z11 * 0.3, 11, z11, 14, z14, 17, z17] as never

const round = { 'line-cap': 'round', 'line-join': 'round' } as const
const source = 'omt'

const fromWorld = (world: string, city: string) =>
  ['interpolate', ['linear'], ['zoom'], 5, world, FAR_ZOOM, city] as never

const size = (...stops: number[]) => ['interpolate', ['linear'], ['zoom'], ...stops] as never

/** Pass a language to get place names; the minimap goes without them. */
export function buildMapStyle(c: MapPalette, lang?: Lang): StyleSpecification {
  return {
    version: 8,
    projection: { type: 'globe' },
    sky: { 'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 0.9, 5, 0.6, 7, 0] },
    glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
    sources: { [source]: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' } },
    layers: [
      { id: 'land', type: 'background', paint: { 'background-color': fromWorld(c.worldLand, c.land) } },
      {
        id: 'green',
        type: 'fill',
        source,
        minzoom: 7,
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
        paint: { 'fill-color': fromWorld(c.worldWater, c.water) },
      },
      {
        id: 'waterway',
        type: 'line',
        source,
        minzoom: 5,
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
        minzoom: 8,
        layout: round,
        paint: { 'line-color': c.major, 'line-width': width(0.8, 2.6, 13) },
      },
      {
        id: 'road-highway-case',
        type: 'line',
        source,
        'source-layer': 'transportation',
        filter: roads('motorway', 'trunk'),
        minzoom: 9,
        layout: round,
        paint: { 'line-color': c.land, 'line-width': width(2.2, 5.4, 20) },
      },
      {
        id: 'road-highway',
        type: 'line',
        source,
        'source-layer': 'transportation',
        filter: roads('motorway', 'trunk'),
        minzoom: 5,
        layout: round,
        paint: { 'line-color': c.highway, 'line-width': width(1.2, 3.2, 15) },
      },
      {
        id: 'border-state',
        type: 'line',
        source,
        'source-layer': 'boundary',
        filter: ['all', ['==', ['get', 'admin_level'], 4], ['!=', ['get', 'maritime'], 1]],
        minzoom: 3,
        maxzoom: 11,
        paint: {
          'line-color': c.border,
          'line-opacity': 0.3,
          'line-width': 0.8,
          'line-dasharray': [3, 2],
        },
      },
      {
        id: 'border-country',
        type: 'line',
        source,
        'source-layer': 'boundary',
        filter: ['all', ['==', ['get', 'admin_level'], 2], ['!=', ['get', 'maritime'], 1]],
        layout: round,
        paint: { 'line-color': c.border, 'line-opacity': 0.75, 'line-width': size(1, 0.7, 5, 1.4, 12, 2.5) },
      },
      ...(lang ? placeNames(c, lang) : []),
    ],
  }
}

function placeNames(c: MapPalette, lang: Lang): LayerSpecification[] {
  const name = ['coalesce', ['get', `name:${lang}`], ['get', 'name:latin'], ['get', 'name']] as never
  const halo = { 'text-halo-color': c.land, 'text-halo-width': 1.4 } as const
  const place = (
    id: string,
    classes: string[],
    textSize: never,
    zooms: { minzoom: number; maxzoom: number },
    strong = false,
  ): LayerSpecification => ({
    id,
    type: 'symbol',
    source,
    'source-layer': 'place',
    filter: ['match', ['get', 'class'], classes, true, false],
    ...zooms,
    layout: {
      'text-field': name,
      'text-font': [strong ? 'Noto Sans Bold' : 'Noto Sans Regular'],
      'text-size': textSize,
      'text-max-width': 7,
      'text-padding': 6,
      'symbol-sort-key': ['coalesce', ['get', 'rank'], 99],
      ...(strong && { 'text-transform': 'uppercase', 'text-letter-spacing': 0.08 }),
    },
    paint: { 'text-color': c.label, 'text-opacity': strong ? 0.95 : 0.8, ...halo },
  })
  // Later layers win when names collide, so the list runs from minor to major.
  return [
    {
      id: 'name-street',
      type: 'symbol',
      source,
      'source-layer': 'transportation_name',
      minzoom: 15,
      layout: {
        'symbol-placement': 'line',
        'text-field': name,
        'text-font': ['Noto Sans Regular'],
        'text-size': 11,
      },
      paint: { 'text-color': c.label, 'text-opacity': 0.65, ...halo },
    },
    {
      id: 'name-sea',
      type: 'symbol',
      source,
      'source-layer': 'water_name',
      filter: ['match', ['get', 'class'], ['ocean', 'sea'], true, false],
      maxzoom: FAR_ZOOM,
      layout: {
        'text-field': name,
        'text-font': ['Noto Sans Italic'],
        'text-size': size(1, 11, 6, 15),
        'text-max-width': 6,
        'text-letter-spacing': 0.1,
      },
      paint: { 'text-color': c.label, 'text-opacity': 0.5 },
    },
    place('name-district', ['suburb', 'neighbourhood'], size(12, 10.5, 16, 13), { minzoom: 12, maxzoom: 16.5 }),
    place('name-town', ['town', 'village'], size(8, 10.5, 13, 14), { minzoom: 8, maxzoom: 13 }),
    place('name-state', ['state', 'province'], size(4, 10, 8, 13), { minzoom: 4.5, maxzoom: 8 }),
    place('name-city', ['city'], size(4, 11, 12, 19), { minzoom: 4, maxzoom: 13 }),
    place('name-country', ['country'], size(1, 10, 5, 16), { minzoom: 1, maxzoom: 8 }, true),
    place('name-continent', ['continent'], size(0, 12, 2, 15), { minzoom: 0, maxzoom: 1 }, true),
  ]
}
