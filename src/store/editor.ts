import { REWARDS } from '../config/categories'
import { PLACE_KINDS } from '../config/places'
import type { Mission, MissionDraft, Place } from '../types/hud'
import { endOfDay, now } from '../utils/clock'
import { useUiStore } from './useUiStore'

const HOUR = 3_600_000

/** Two hours from now on a round quarter, kept within today while the day allows it. */
export function defaultDueAt() {
  const time = now()
  const quarter = 15 * 60_000
  const suggested = Math.ceil((time + 2 * HOUR) / quarter) * quarter
  const lastSlot = endOfDay(time) - 59_999
  return new Date(suggested > lastSlot && lastSlot > time ? lastSlot : suggested).toISOString()
}

export function openEditor(
  location: MissionDraft['location'] = { type: 'base' },
  category: MissionDraft['category'] = 'work',
) {
  useUiStore.getState().set({
    view: 'map',
    editor: {
      draft: {
        title: '',
        category,
        dueAt: defaultDueAt(),
        rewardCash: REWARDS.standard.cash,
        rewardXp: REWARDS.standard.xp,
        location,
      },
    },
  })
}

export const newMissionAt = (place: Place) =>
  openEditor({ type: 'place', placeId: place.id }, PLACE_KINDS[place.kind].category)

/** A new place starts on the map: the form opens once a spot is clicked. */
export function startNewPlace() {
  useUiStore.getState().set({
    view: 'map',
    selectedPlaceId: null,
    selectedId: null,
    picking: 'place',
    placeEditor: { draft: { kind: 'home', name: '' } },
  })
}

export function editPlace({ id, ...draft }: Place) {
  useUiStore.getState().set({ placeEditor: { placeId: id, draft } })
}

export function cancelPicking() {
  const { picking, placeEditor, set } = useUiStore.getState()
  const abandoned = picking === 'place' && !placeEditor?.draft.location
  set(abandoned ? { picking: null, placeEditor: null } : { picking: null })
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
        location: m.location.type === 'base' ? { type: 'base' } : m.location,
      },
    },
  })
}
