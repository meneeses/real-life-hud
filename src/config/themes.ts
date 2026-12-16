import type { ThemeId } from '../types/hud'

export interface MapPalette {
  land: string
  water: string
  park: string
  building: string
  minor: string
  major: string
  highway: string
  /** Seen from far away, where land and sea need more contrast than city blocks do. */
  worldLand: string
  worldWater: string
  border: string
  label: string
}

/** HUD tokens for each skin live in index.css under [data-theme]; map colors live here. */
export const THEMES: Record<ThemeId, { name: string; swatch: string[]; map: MapPalette }> = {
  'vice-neon': {
    name: 'Vice Neon',
    swatch: ['#c042cf', '#f77435', '#35c9e8'],
    map: {
      land: '#131519',
      water: '#1a2a40',
      park: '#152523',
      building: '#171a20',
      minor: '#292d37',
      major: '#383d49',
      highway: '#444a57',
      worldLand: '#343a4d',
      worldWater: '#0d1b30',
      border: '#b45cc4',
      label: '#c9cfdb',
    },
  },
  'west-coast': {
    name: 'West Coast',
    swatch: ['#2f9e5b', '#b7e36a', '#8fd6a8'],
    map: {
      land: '#0f1411',
      water: '#14302f',
      park: '#1a3020',
      building: '#141b16',
      minor: '#25302a',
      major: '#37463c',
      highway: '#4b5d50',
      worldLand: '#2c4434',
      worldWater: '#0a1f21',
      border: '#6fb584',
      label: '#c3d6c8',
    },
  },
  'classic-2004': {
    name: 'Classic 2004',
    swatch: ['#d98a1f', '#f3c766', '#e8dcc0'],
    map: {
      land: '#12100c',
      water: '#1f2a30',
      park: '#222313',
      building: '#19160f',
      minor: '#2e281c',
      major: '#463c28',
      highway: '#635335',
      worldLand: '#453b27',
      worldWater: '#121c22',
      border: '#c08a35',
      label: '#dccda9',
    },
  },
}

export const THEME_IDS = Object.keys(THEMES) as ThemeId[]
