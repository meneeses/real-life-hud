/** Player actions: the data change plus the sound and feedback that go with it. */
import { buildDemo, demoStart } from '../config/demoData'
import { getT } from '../i18n/useT'
import type { BaseSource, LngLat } from '../types/hud'
import { advanceClock, now, setClockOffset } from '../utils/clock'
import { playSound, type Sound } from '../utils/soundEngine'
import { pauseWrites } from './storage'
import { useHudStore, type HudData } from './useHudStore'
import { useSettings } from './useSettings'
import { useUiStore } from './useUiStore'

const ui = () => useUiStore.getState()
const hud = () => useHudStore.getState()

export function sound(name: Sound) {
  if (useSettings.getState().sound) playSound(name)
}

export function selectMission(id: string | null) {
  sound('click')
  ui().select(id)
}

export function finishMission(id: string) {
  const result = hud().completeMission(id)
  if (!result) return
  sound('complete')
  ui().set({ celebration: result, selectedId: null })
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
  const late = hud().tickOverdue()
  if (!late.length) return
  sound('alert')
  for (const m of late) ui().toast({ tone: 'alert', text: getT().toast.overdue(m.title) })
}

export function setBase(base: LngLat, source: BaseSource) {
  hud().setBase(base, source)
  ui().toast({ tone: 'info', text: getT().location.set })
}

let realData: HudData | null = null

const closeEverything = { hudHidden: false, editor: null, picking: null, celebration: null, toasts: [] }

export function enterDemo() {
  if (!realData) {
    const { missions, player } = hud()
    realData = { missions, player }
  }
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
  const { missions, player, replaceAll } = hud()
  const active = missions
    .filter((m) => m.status === 'active')
    .sort((a, b) => a.dueAt.localeCompare(b.dueAt))
  const target = active.find((m) => m.id === ui().selectedId) ?? active[0]
  if (!target) return
  const dueAt = new Date(now() - 60_000).toISOString()
  replaceAll({ player, missions: missions.map((m) => (m === target ? { ...m, dueAt } : m)) })
  runTick()
}
