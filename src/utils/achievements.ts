import type { Achievements, Mission, PlayerState } from '../types/hud'
import { wantedStars } from './wantedEngine'

export const ACHIEVEMENT_IDS = ['clean', 'speedrunner', 'legend'] as const
export const CLEAN_DAYS = 3
export const MORNING_MISSIONS = 3
export const LEGEND_CASH = 10_000
const DAY = 86_400_000

const iso = (time: number) => new Date(time).toISOString()

const finished = (missions: Mission[]) =>
  missions
    .filter((m) => m.completedAt)
    .sort((a, b) => Date.parse(a.completedAt!) - Date.parse(b.completedAt!))

/** When a third mission was first finished before noon on the same local day. */
export function speedrunnerAt(missions: Mission[]) {
  const mornings = new Map<string, number>()
  for (const { completedAt } of finished(missions)) {
    const date = new Date(completedAt!)
    if (date.getHours() >= 12) continue
    const count = (mornings.get(date.toDateString()) ?? 0) + 1
    if (count === MORNING_MISSIONS) return completedAt!
    mornings.set(date.toDateString(), count)
  }
  return null
}

/** When the balance crossed the mark. Cash is never spent, so the balance is all that was earned. */
export function legendAt(missions: Mission[], cash: number, now: number) {
  if (cash < LEGEND_CASH) return null
  let sum = 0
  for (const m of finished(missions)) {
    sum += m.rewardCash
    if (sum >= LEGEND_CASH) return m.completedAt!
  }
  return iso(now)
}

/**
 * Follows the current stretch without a star. Runs right after `tick`, which may be catching up
 * on days the app was closed, so the stretch ends at the missed deadline and not at `now`.
 */
export function trackStarFree(
  before: PlayerState,
  after: { missions: Mission[]; player: PlayerState; newlyOverdue: Mission[] },
  now: number,
) {
  const free = wantedStars(after.missions, after.player.residualHeat) === 0
  const end = free ? now : Math.min(now, ...after.newlyOverdue.map((m) => Date.parse(m.dueAt)))

  let since = before.starFreeSince
  if (since === null && free) {
    // Leftover stars cool on a schedule, so the moment the last one went away is known.
    const cooledAt =
      before.residualHeat > 0 && before.cleanSince
        ? Date.parse(before.cleanSince) + before.residualHeat * DAY
        : now
    // An empty account isn't a clean record: the count starts with the first mission.
    if (after.missions.length || before.residualHeat > 0) since = iso(Math.min(cooledAt, now))
  }

  const goal = since === null ? Infinity : Date.parse(since) + CLEAN_DAYS * DAY
  return { starFreeSince: free ? since : null, cleanRecordAt: goal <= end ? iso(goal) : null }
}

/** Adds what was just earned. Achievements are never taken back. */
export function unlock(
  current: Achievements,
  missions: Mission[],
  cash: number,
  cleanRecordAt: string | null,
  now: number,
) {
  const earned: Achievements = {
    clean: current.clean ?? cleanRecordAt ?? undefined,
    speedrunner: current.speedrunner ?? speedrunnerAt(missions) ?? undefined,
    legend: current.legend ?? legendAt(missions, cash, now) ?? undefined,
  }
  const unlocked = ACHIEVEMENT_IDS.filter((id) => earned[id] && !current[id])
  return { achievements: unlocked.length ? earned : current, unlocked }
}

/** How far along each achievement is right now, in its own unit and never past the goal. */
export function achievementProgress(missions: Mission[], player: PlayerState, now: number) {
  const today = new Date(now).toDateString()
  const mornings = missions.filter((m) => {
    const date = m.completedAt ? new Date(m.completedAt) : null
    return date && date.toDateString() === today && date.getHours() < 12
  }).length
  const clean = player.starFreeSince ? (now - Date.parse(player.starFreeSince)) / DAY : 0
  const of = (value: number, goal: number) => ({ value: Math.min(goal, Math.max(0, value)), goal })
  return {
    clean: of(clean, CLEAN_DAYS),
    speedrunner: of(mornings, MORNING_MISSIONS),
    legend: of(player.cash, LEGEND_CASH),
  }
}
