import { REWARDS } from '../config/categories'
import type { Mission, MissionDraft } from '../types/hud'
import { endOfDay, now } from '../utils/clock'
import { useUiStore } from './useUiStore'

const HOUR = 3_600_000

/** Two hours from now on a round quarter, kept within today while the day allows it. */
function defaultDueAt() {
  const time = now()
  const quarter = 15 * 60_000
  const suggested = Math.ceil((time + 2 * HOUR) / quarter) * quarter
  const lastSlot = endOfDay(time) - 59_999
  return new Date(suggested > lastSlot && lastSlot > time ? lastSlot : suggested).toISOString()
}

export function openEditor(location: MissionDraft['location'] = { type: 'base' }) {
  useUiStore.getState().set({
    view: 'map',
    editor: {
      draft: {
        title: '',
        category: 'work',
        dueAt: defaultDueAt(),
        rewardCash: REWARDS.standard.cash,
        rewardXp: REWARDS.standard.xp,
        location,
      },
    },
  })
}

export function editMission(m: Mission) {
  useUiStore.getState().set({
    editor: {
      missionId: m.id,
      draft: {
        title: m.title,
        notes: m.notes,
        category: m.category,
        dueAt: m.dueAt,
        rewardCash: m.rewardCash,
        rewardXp: m.rewardXp,
        wantedRelief: m.wantedRelief,
        location: m.location.type === 'geo' ? m.location : { type: 'base' },
      },
    },
  })
}
