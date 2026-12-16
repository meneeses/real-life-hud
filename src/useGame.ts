import { useEffect } from 'react'
import { cancelPicking } from './store/editor'
import { enterDemo, runTick, selectMission, selectPlace, toggleDemo } from './store/game'
import { HUD_STORAGE_KEY, useHudStore } from './store/useHudStore'
import { useUiStore } from './store/useUiStore'

const TICK_MS = 15_000

export function useGameLoop() {
  useEffect(() => {
    if (new URLSearchParams(location.search).has('demo')) enterDemo()
    runTick()
    const id = setInterval(runTick, TICK_MS)
    const onVisible = () => document.visibilityState === 'visible' && runTick()
    // Another tab saved: take its data instead of overwriting it later.
    const onStorage = (e: StorageEvent) => {
      if (e.key === HUD_STORAGE_KEY && !useUiStore.getState().demo) {
        void useHudStore.persist.rehydrate()
      }
    }
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('storage', onStorage)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('storage', onStorage)
    }
  }, [])
}

export function useShortcuts() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return
      if ((e.target as HTMLElement).closest('dialog, input, textarea, select')) return
      const ui = useUiStore.getState()
      const key = e.key.toLowerCase()
      if (key === 'm' && !e.shiftKey) ui.set({ hudHidden: !ui.hudHidden, view: 'map' })
      else if (key === 'd' && e.shiftKey) toggleDemo()
      else if (key === 'escape' && ui.picking) cancelPicking()
      else if (key === 'escape' && ui.selectedId) selectMission(null)
      else if (key === 'escape' && ui.selectedPlaceId) selectPlace(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
}
