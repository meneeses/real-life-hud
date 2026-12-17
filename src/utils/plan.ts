/** What goes to the AI and what comes back. Nothing it answers is trusted before passing here. */
import { CATEGORY_IDS, REWARDS, type RewardSize } from '../config/categories'
import { PLACE_KIND_IDS } from '../config/places'
import type { MissionDraft, Place, PlaceKind } from '../types/hud'

export const MAX_PLAN_TEXT = 1000

export interface SuggestedPlace {
  key: string
  kind: PlaceKind
  name: string
  /** What to look up on the map, when the player said enough to find it. */
  search: string | null
}

export interface SuggestedMission {
  key: string
  draft: Omit<MissionDraft, 'location'>
  /** A place already saved, one suggested along with the mission, or the base. */
  at: { type: 'base' } | { type: 'place'; placeId: string } | { type: 'new'; key: string }
}

export interface Plan {
  places: SuggestedPlace[]
  missions: SuggestedMission[]
}

const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']
const pad = (n: number) => String(n).padStart(2, '0')
const localDay = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

/** Saved places go by a short id, and their coordinates never leave the app. */
export function planRequest(text: string, places: Place[], time: number) {
  const today = new Date(time)
  return {
    text: text.trim().slice(0, MAX_PLAN_TEXT),
    today: `${WEEKDAYS[today.getDay()]} ${localDay(today)} ${pad(today.getHours())}:${pad(today.getMinutes())}`,
    places: places.map(({ name, kind }, i) => ({ id: `s${i + 1}`, name, kind })),
  }
}

type Raw = Record<string, unknown>
const list = (value: unknown) =>
  (Array.isArray(value) ? value : []).filter((v): v is Raw => Boolean(v) && typeof v === 'object')
const clean = (value: unknown, max: number) =>
  typeof value === 'string' ? value.trim().slice(0, max) : ''
const oneOf = <T extends string>(options: readonly T[], value: unknown, fallback: T) =>
  options.find((option) => option === value) ?? fallback

/**
 * The AI only repeats the day the player said and the date is worked out here, because it gets
 * calendar math wrong. A weekday is the next one after today.
 */
export function readDue(day: unknown, hour: unknown, time: number): string | null {
  const clock = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(clean(hour, 5))
  const said = clean(day, 10).toLowerCase()
  if (!said && !clock) return null
  const due = new Date(time)
  const weekday = WEEKDAYS.indexOf(said)
  const date = /^(\d{4})-(\d{2})-(\d{2})$/.exec(said)
  if (date) due.setFullYear(+date[1], +date[2] - 1, +date[3])
  else if (weekday >= 0) due.setDate(due.getDate() + ((weekday - due.getDay() + 6) % 7) + 1)
  else if (said === 'tomorrow') due.setDate(due.getDate() + 1)
  else if (said && said !== 'today') return null
  due.setHours(clock ? +clock[1] : 18, clock ? +clock[2] : 0, 0, 0)
  if (due.getTime() <= time) {
    // "At 9" said at noon is tomorrow's. "Today" with no time left falls back to the usual one.
    if (!said) due.setDate(due.getDate() + 1)
    else if (!clock) return null
  }
  return due.toISOString()
}

/** `places` must be the list the request was made with. */
export function readPlan(answer: unknown, places: Place[], time: number, fallbackDue: string): Plan {
  const raw = (answer ?? {}) as Raw
  const isSaved = (id: unknown) => places.some((_, n) => id === `s${n + 1}`)
  const suggested = list(raw.places)
    .filter((p) => !isSaved(p.id)) // Sometimes it lists the saved ones again.
    .slice(0, 10)
    .map((p) => ({
      key: clean(p.id, 8),
      kind: oneOf(PLACE_KIND_IDS, p.kind, 'other'),
      name: clean(p.name, 40),
      search: clean(p.search, 120) || null,
    }))
    .filter((p, i, all) => p.key && all.findIndex((o) => o.key === p.key) === i)

  const missions = list(raw.missions)
    .slice(0, 10)
    .flatMap((m, i): SuggestedMission[] => {
      const title = clean(m.title, 80)
      if (!title) return []
      const reward = REWARDS[oneOf(Object.keys(REWARDS) as RewardSize[], m.size, 'standard')]
      const saved = places.find((_, n) => m.place === `s${n + 1}`)
      const fresh = suggested.find((p) => p.key === m.place)
      return [
        {
          key: `m${i + 1}`,
          draft: {
            title,
            notes: clean(m.notes, 500) || undefined,
            category: oneOf(CATEGORY_IDS, m.category, 'errand'),
            dueAt: readDue(m.day, m.time, time) ?? fallbackDue,
            rewardCash: reward.cash,
            rewardXp: reward.xp,
          },
          at: saved
            ? { type: 'place', placeId: saved.id }
            : fresh
              ? { type: 'new', key: fresh.key }
              : { type: 'base' },
        },
      ]
    })
  return { places: suggested, missions }
}
