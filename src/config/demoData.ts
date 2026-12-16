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
const PLACES = {
  en: { home: 'Home', gym: 'Gym', later: ['Book a check-up', 'Do the laundry', 'Water the plants'] },
  pt: { home: 'Casa', gym: 'Academia', later: ['Marcar avaliação física', 'Lavar roupa', 'Regar as plantas'] },
}
interface Past {
  title: Record<Lang, string>
  category: MissionCategory
  size: RewardSize
  daysAgo: number
  due: [number, number]
  done: [number, number]
}
const past = (
  en: string,
  pt: string,
  category: MissionCategory,
  size: RewardSize,
  daysAgo: number,
  due: [number, number],
  done: [number, number],
): Past => ({ title: { en, pt }, category, size, daysAgo, due, done })

/** Six weeks of play. The rewards add up to the balance, and 13 days ago earned "Speedrunner". */
const HISTORY: Past[] = [
  past('Review pull requests', 'Revisar pull requests', 'tech', 'quick', 1, [18, 0], [17, 10]),
  past('Morning run', 'Corrida matinal', 'health', 'quick', 2, [8, 30], [7, 45]),
  past('Study MapLibre', 'Estudar MapLibre', 'study', 'major', 3, [18, 0], [16, 20]),
  past('Pay the bills', 'Pagar contas', 'errand', 'quick', 4, [18, 0], [13, 5]),
  past('Client call', 'Reunião com cliente', 'work', 'standard', 5, [15, 0], [14, 50]),
  past('Fix the login bug', 'Corrigir bug do login', 'tech', 'quick', 8, [17, 0], [15, 30]),
  past('Plan the sprint', 'Planejar a sprint', 'work', 'quick', 13, [12, 0], [11, 30]),
  past('Answer emails', 'Responder e-mails', 'work', 'quick', 13, [10, 0], [9, 40]),
  past('Yoga class', 'Aula de ioga', 'health', 'quick', 13, [9, 0], [8, 15]),
  past('Publish the case study', 'Publicar estudo de caso', 'tech', 'major', 19, [18, 0], [17, 25]),
  past('Return the package', 'Devolver encomenda', 'errand', 'quick', 22, [14, 0], [18, 40]),
  past('Finish the course', 'Terminar o curso', 'study', 'major', 26, [20, 0], [19, 10]),
  past('Update the portfolio', 'Atualizar portfólio', 'tech', 'quick', 29, [12, 0], [16, 5]),
  past('Leg day', 'Treino de pernas', 'health', 'quick', 34, [19, 0], [18, 20]),
]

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
  const spot = (x: number, y: number) => offsetByPixels(DEMO_BASE, x, y, MAP_ZOOM, DEMO_BEARING)
  const atPlace = (placeId: string): Partial<Mission> => ({ location: { type: 'place', placeId } })
  const { home, gym, later } = PLACES[lang]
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
    location: { type: 'geo', ...spot(...px) },
    createdAt: at(8, 0),
    ...extra,
  })

  return {
    places: [
      { id: 'demo-home', kind: 'home', name: home, location: spot(165, -20) },
      { id: 'demo-gym', kind: 'gym', name: gym, location: spot(-239, 129) },
    ],
    missions: [
      mission(0, 'work', 'standard', at(16, 0), [-102, -55], { status: 'overdue' }),
      mission(1, 'tech', 'major', at(18, 0), [-162, -189], { wantedRelief: 1 }),
      mission(2, 'health', 'standard', at(19, 30), [0, 0], atPlace('demo-gym')),
      mission(3, 'study', 'quick', at(21, 0), [95, 158]),
      ...later.map((title, i): Mission => ({
        ...mission(0, i ? 'errand' : 'health', 'quick', at(10 + i, 0, i + 1), [0, 0]),
        ...atPlace(i ? 'demo-home' : 'demo-gym'),
        id: `demo-later-${i}`,
        title,
      })),
      ...HISTORY.map(
        ({ title, category, size, daysAgo, due, done }, i): Mission => ({
          ...mission(0, category, size, at(...due, -daysAgo), [0, 0]),
          ...(category === 'health' && atPlace('demo-gym')),
          id: `demo-done-${i}`,
          title: title[lang],
          status: 'completed',
          createdAt: at(8, 0, -daysAgo - 1),
          completedAt: at(...done, -daysAgo),
        }),
      ),
    ],
    player: {
      cash: 2450,
      xp: 1855,
      residualHeat: 1,
      cleanSince: null,
      starFreeSince: null,
      base: DEMO_BASE,
      baseSource: 'manual',
    },
    achievements: { speedrunner: at(11, 30, -13) },
  }
}
