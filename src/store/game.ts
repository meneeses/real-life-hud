/** Player actions: the data change plus the sound and feedback that go with it. */
import { buildDemo, demoStart } from '../config/demoData'
import { getT } from '../i18n/useT'
import type { BaseSource, LngLat, PlaceDraft } from '../types/hud'
import { advanceClock, now, setClockOffset } from '../utils/clock'
import { playSound, type Sound } from '../utils/soundEngine'
import { pauseWrites } from './storage'
import { hudData, useHudStore, type HudData } from './useHudStore'
import { useSettings } from './useSettings'
import { useUiStore } from './useUiStore'

const ui = () => useUiStore.getState()
const hud = () => useHudStore.getState()

export function sound(name: Sound, delay = 0) {
  if (useSettings.getState().sound) playSound(name, delay)
}

export function selectMission(id: string | null) {
  sound('click')
  ui().select(id)
}

export function selectPlace(id: string | null) {
  sound('click')
  ui().selectPlace(id)
}

export function removePlace(id: string) {
  const deleted = hud().deletePlace(id)
  if (!deleted) return
  const t = getT()
  ui().selectPlace(null)
  ui().toast({
    tone: 'info',
    text: t.places.removed(deleted.place.name, deleted.missionIds.length),
    action: { label: t.toast.undo, run: () => hud().restorePlace(deleted) },
  })
}

export function finishMission(id: string) {
  const result = hud().completeMission(id)
  if (!result) return
  sound('complete')
  // Back to the rest of the list when the mission belonged to a place.
  const at = result.mission.location
  ui().set({
    celebration: result,
    selectedId: null,
    selectedPlaceId: at.type === 'place' ? at.placeId : null,
  })
  runTick()
}

export function removeMission(id: string) {
  const mission = hud().deleteMission(id)
  if (!mission) return
  const t = getT()
  if (ui().selectedId === id) ui().select(null)
  ui().toast({
    tone: 'info',
    text: (mission.status === 'overdue' ? t.toast.removedLate : t.toast.removed)(mission.title),
    action: { label: t.toast.undo, run: () => hud().restoreMission(mission) },
  })
}

export function runTick() {
  const t = getT()
  const { late, unlocked } = hud().tick()
  if (late.length) sound('alert')
  for (const m of late) ui().toast({ tone: 'alert', text: t.toast.overdue(m.title) })
  // Let the "mission passed" chord or the siren ring out first.
  if (unlocked.length) sound('unlock', ui().celebration || late.length ? 1.1 : 0)
  for (const id of unlocked) {
    ui().toast({
      tone: 'trophy',
      text: t.toast.unlocked(t.achievements.items[id].name),
      action: {
        label: t.toast.view,
        run: () => ui().set({ view: 'achievements', hudHidden: false }),
      },
    })
  }
}

export function setBase(base: LngLat, source: BaseSource) {
  hud().setBase(base, source)
  ui().toast({ tone: 'info', text: getT().location.set })
}

/** Until the player sets a base it is only a guess from the time zone; home is a better one. */
export function adoptHome({ kind, location }: PlaceDraft) {
  if (kind === 'home' && hud().player.baseSource === 'timezone') setBase(location, 'manual')
}

export function createPlace(draft: PlaceDraft) {
  const place = hud().addPlace(draft)
  adoptHome(draft)
  return place
}

let realData: HudData | null = null

const closeEverything = {
  hudHidden: false,
  editor: null,
  placeEditor: null,
  selectedPlaceId: null,
  picking: null,
  celebration: null,
  toasts: [],
}

export function enterDemo() {
  realData ??= hudData()
  pauseWrites(true)
  const start = demoStart()
  setClockOffset(start - Date.now())
  hud().replaceAll(buildDemo(start, useSettings.getState().lang))
  ui().set({ ...closeEverything, demo: true, view: 'map', selectedId: 'demo-1' })
}

export function exitDemo() {
  if (!realData) return
  setClockOffset(0)
  pauseWrites(false)
  hud().replaceAll(realData)
  realData = null
  ui().set({ ...closeEverything, demo: false, selectedId: null })
  ui().toast({ tone: 'info', text: getT().toast.demoOff })
  runTick()
}

export const toggleDemo = () => (ui().demo ? exitDemo() : enterDemo())

export function advanceDemo(minutes: number) {
  advanceClock(minutes * 60_000)
  runTick()
}

/** Makes the selected mission (or the next one due) late right now. */
export function forceOverdue() {
  const { missions, replaceAll } = hud()
  const active = missions
    .filter((m) => m.status === 'active')
    .sort((a, b) => a.dueAt.localeCompare(b.dueAt))
  const target = active.find((m) => m.id === ui().selectedId) ?? active[0]
  if (!target) return
  const dueAt = new Date(now() - 60_000).toISOString()
  replaceAll({ missions: missions.map((m) => (m === target ? { ...m, dueAt } : m)) })
  runTick()
}
