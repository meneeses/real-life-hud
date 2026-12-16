import type { HudData } from '../store/useHudStore'
import type { Lang, LngLat, Mission, MissionCategory } from '../types/hud'
import { offsetByPixels } from '../utils/radarMath'
import { REWARDS, type RewardSize } from './categories'
import { DEMO_BEARING, MAP_ZOOM } from './mapStyle'

/** Where the base sits on a desktop screen, relative to its center (as in the mockup). */
export const DEMO_BASE_OFFSET: [number, number] = [65, 54]
const DEMO_CENTER: LngLat = { lng: -75.183, lat: 39.9475 } // Schuylkill River, Philadelphia
export const DEMO_BASE = offsetByPixels(DEMO_CENTER, ...DEMO_BASE_OFFSET, MAP_ZOOM, DEMO_BEARING)

const TITLES = {
  en: ['Send the proposal', 'Finish the prototype', 'Gym workout', 'Read 20 pages'],
  pt: ['Enviar proposta', 'Finalizar protótipo', 'Treino academia', 'Ler 20 páginas'],
}
const HISTORY = {
  en: ['Review pull requests', 'Morning run', 'Study MapLibre', 'Pay the bills', 'Client call'],
  pt: ['Revisar pull requests', 'Corrida matinal', 'Estudar MapLibre', 'Pagar contas', 'Reunião com cliente'],
}
const HISTORY_CATEGORIES: MissionCategory[] = ['tech', 'health', 'study', 'errand', 'work']

/** The coming Wednesday at 17:21, the moment shown in the mockup. */
export function demoStart(today = new Date()) {
  const d = new Date(today)
  d.setDate(d.getDate() + ((3 - d.getDay() + 7) % 7))
  d.setHours(17, 21, 0, 0)
  return d.getTime()
}

export function buildDemo(start: number, lang: Lang): HudData {
  const at = (hours: number, minutes: number, dayOffset = 0) => {
    const d = new Date(start)
    d.setDate(d.getDate() + dayOffset)
    d.setHours(hours, minutes, 0, 0)
    return d.toISOString()
  }
  const mission = (
    i: number,
    category: MissionCategory,
    size: RewardSize,
    dueAt: string,
    px: [number, number],
    extra: Partial<Mission> = {},
  ): Mission => ({
    id: `demo-${i}`,
    title: TITLES[lang][i],
    category,
    dueAt,
    rewardCash: REWARDS[size].cash,
    rewardXp: REWARDS[size].xp,
    wantedImpact: 1,
    status: 'active',
    location: { type: 'geo', ...offsetByPixels(DEMO_BASE, px[0], px[1], MAP_ZOOM, DEMO_BEARING) },
    createdAt: at(8, 0),
    ...extra,
  })

  return {
    missions: [
      mission(0, 'work', 'standard', at(16, 0), [-102, -55], { status: 'overdue' }),
      mission(1, 'tech', 'major', at(18, 0), [-162, -189], { wantedRelief: 1 }),
      mission(2, 'health', 'standard', at(19, 30), [-239, 129]),
      mission(3, 'study', 'quick', at(21, 0), [95, 158]),
      ...HISTORY[lang].map(
        (title, i): Mission => ({
          ...mission(0, HISTORY_CATEGORIES[i], 'standard', at(18, 0, -i - 1), [0, 0]),
          id: `demo-done-${i}`,
          title,
          status: 'completed',
          completedAt: at(17, 10, -i - 1),
        }),
      ),
    ],
    player: {
      cash: 2450,
      xp: 1855,
      residualHeat: 1,
      cleanSince: null,
      base: DEMO_BASE,
      baseSource: 'manual',
    },
  }
}
