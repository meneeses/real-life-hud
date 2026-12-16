import { CATEGORY_IDS } from '../config/categories'
import type { Mission } from '../types/hud'

export interface WeekStats {
  /** Monday at midnight, local time. */
  start: number
  onTime: number
  late: number
}

/**
 * Each mission counts once: when it was finished in time, or when its deadline was missed
 * (finished afterwards or not). Open missions that can still make it don't count yet.
 */
export function outcome(m: Mission, now: number) {
  const due = Date.parse(m.dueAt)
  const done = m.completedAt ? Date.parse(m.completedAt) : null
  if ((done ?? now) > due) return { late: true, at: due }
  return done === null ? null : { late: false, at: done }
}

/** Monday of the week `time` is in, `offset` weeks away. Uses dates, so clock changes are safe. */
export function weekStart(time: number, offset = 0) {
  const d = new Date(time)
  d.setHours(0, 0, 0, 0)
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7) + offset * 7)
  return d.getTime()
}

/** The last `count` weeks, oldest first, ending with the current one. */
export function weeklyStats(missions: Mission[], now: number, count = 6): WeekStats[] {
  const weeks = Array.from({ length: count }, (_, i) => ({
    start: weekStart(now, i - count + 1),
    onTime: 0,
    late: 0,
  }))
  for (const m of missions) {
    const result = outcome(m, now)
    const week = result && weeks.find((w) => w.start === weekStart(result.at))
    if (week) week[result.late ? 'late' : 'onTime']++
  }
  return weeks
}

/** Rounded down, so 100% always means nothing was late. Null until there is something to rate. */
export function onTimeRate(missions: Mission[], now: number) {
  const results = missions.flatMap((m) => outcome(m, now) ?? [])
  const onTime = results.filter((r) => !r.late).length
  const total = results.length
  return { onTime, total, percent: total ? Math.floor((onTime * 100) / total) : null }
}

/** Finished missions per category, largest first. */
export function completedByCategory(missions: Mission[]) {
  return CATEGORY_IDS.map((category) => ({
    category,
    count: missions.filter((m) => m.completedAt && m.category === category).length,
  })).sort((a, b) => b.count - a.count)
}
