import type { Mission, PlayerState } from '../types/hud'

export const MAX_STARS = 5
export const XP_PER_LEVEL = 500
const DAY = 86_400_000

const isOverdue = (m: Mission) => m.status === 'overdue'

export function wantedStars(missions: Mission[], residualHeat: number) {
  const heat = missions.filter(isOverdue).reduce((sum, m) => sum + m.wantedImpact, residualHeat)
  return Math.min(MAX_STARS, Math.max(0, heat))
}

/** Brings statuses in line with the clock and cools residual heat after each clean day. */
export function tick(missions: Mission[], player: PlayerState, now: number) {
  const newlyOverdue: Mission[] = []
  let changed = false
  const next = missions.map((m) => {
    if (m.status !== 'active' || Date.parse(m.dueAt) >= now) return m
    changed = true
    const late: Mission = { ...m, status: 'overdue' }
    newlyOverdue.push(late)
    return late
  })

  let { residualHeat, cleanSince } = player
  if (residualHeat === 0 || next.some(isOverdue)) {
    cleanSince = null
  } else if (cleanSince === null) {
    cleanSince = new Date(now).toISOString()
  } else {
    const days = Math.floor((now - Date.parse(cleanSince)) / DAY)
    if (days > 0) {
      residualHeat = Math.max(0, residualHeat - days)
      cleanSince = residualHeat ? new Date(Date.parse(cleanSince) + days * DAY).toISOString() : null
    }
  }

  const playerChanged = residualHeat !== player.residualHeat || cleanSince !== player.cleanSince
  return {
    missions: changed ? next : missions,
    player: playerChanged ? { ...player, residualHeat, cleanSince } : player,
    newlyOverdue,
  }
}

export interface CompletionResult {
  mission: Mission
  cash: number
  xp: number
  starsRemoved: number
}

export function complete(missions: Mission[], player: PlayerState, id: string, now: number) {
  const target = missions.find((m) => m.id === id)
  if (!target || target.status === 'completed') return null

  const before = wantedStars(missions, player.residualHeat)
  const done: Mission = { ...target, status: 'completed', completedAt: new Date(now).toISOString() }
  const nextMissions = missions.map((m) => (m.id === id ? done : m))
  const residualHeat = Math.max(0, player.residualHeat - (target.wantedRelief ?? 0))
  const nextPlayer: PlayerState = {
    ...player,
    cash: player.cash + target.rewardCash,
    xp: player.xp + target.rewardXp,
    residualHeat,
  }
  const result: CompletionResult = {
    mission: done,
    cash: target.rewardCash,
    xp: target.rewardXp,
    starsRemoved: before - wantedStars(nextMissions, residualHeat),
  }
  return { missions: nextMissions, player: nextPlayer, result }
}

/** Deleting an overdue mission is not an escape: its stars stay as residual heat. */
export function remove(missions: Mission[], player: PlayerState, id: string) {
  const target = missions.find((m) => m.id === id)
  const heat = target && isOverdue(target) ? target.wantedImpact : 0
  return {
    missions: missions.filter((m) => m.id !== id),
    player: heat
      ? { ...player, residualHeat: Math.min(MAX_STARS, player.residualHeat + heat) }
      : player,
  }
}

/** Stars the player would lose by finishing this mission now. */
export function starsIfCompleted(mission: Mission, missions: Mission[], player: PlayerState) {
  return complete(missions, player, mission.id, 0)?.result.starsRemoved ?? 0
}

export function levelProgress(xp: number) {
  return { level: Math.floor(xp / XP_PER_LEVEL) + 1, progress: (xp % XP_PER_LEVEL) / XP_PER_LEVEL }
}

/** Consecutive days, ending today or yesterday, with at least one completed mission. */
export function dayStreak(missions: Mission[], now: number) {
  const days = new Set(
    missions.flatMap((m) => (m.completedAt ? [new Date(m.completedAt).toDateString()] : [])),
  )
  const cursor = new Date(now)
  if (!days.has(cursor.toDateString())) cursor.setDate(cursor.getDate() - 1)
  let streak = 0
  while (days.has(cursor.toDateString())) {
    streak++
    cursor.setDate(cursor.getDate() - 1)
  }
  return streak
}
