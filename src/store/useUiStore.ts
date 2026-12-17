import { create } from 'zustand'
import type { LngLat, MissionDraft, PlaceDraft, View } from '../types/hud'
import type { CompletionResult } from '../utils/wantedEngine'

export interface Toast {
  id: number
  text: string
  tone: 'info' | 'alert' | 'trophy'
  action?: { label: string; run: () => void }
}

export interface Editor {
  /** Present when editing an existing mission. */
  missionId?: string
  draft: MissionDraft
  /** Takes over what normally follows adding the mission: a toast and selecting it. */
  onSaved?: (id: string) => void
}

export interface PlaceEditor {
  placeId?: string
  /** A new place has no location until the map is clicked. */
  draft: Omit<PlaceDraft, 'location'> & { location?: LngLat }
  /** Same as in `Editor`. */
  onSaved?: (id: string) => void
}

interface UiState {
  view: View
  selectedId: string | null
  /** The place whose missions are open. Never set together with `selectedId`. */
  selectedPlaceId: string | null
  /** Changes on every focus request, so re-selecting a mission flies to it again. */
  focusNonce: number
  hudHidden: boolean
  /** The map is zoomed out to a region or the whole globe. */
  farView: boolean
  editor: Editor | null
  placeEditor: PlaceEditor | null
  picking: 'mission' | 'base' | 'place' | null
  celebration: CompletionResult | null
  demo: boolean
  toasts: Toast[]
}

interface UiStore extends UiState {
  set: (patch: Partial<UiState>) => void
  select: (id: string | null) => void
  selectPlace: (id: string | null) => void
  toast: (toast: Omit<Toast, 'id'>) => void
  dismissToast: (id: number) => void
}

let toastId = 0

export const useUiStore = create<UiStore>()((set) => ({
  view: 'map',
  selectedId: null,
  selectedPlaceId: null,
  focusNonce: 0,
  hudHidden: false,
  farView: false,
  editor: null,
  placeEditor: null,
  picking: null,
  celebration: null,
  demo: false,
  toasts: [],
  set: (patch) => set(patch),
  select: (selectedId) =>
    set((s) =>
      selectedId
        ? {
            selectedId,
            selectedPlaceId: null,
            focusNonce: s.focusNonce + 1,
            view: 'map',
            hudHidden: false,
          }
        : { selectedId },
    ),
  selectPlace: (selectedPlaceId) =>
    set((s) =>
      selectedPlaceId
        ? {
            selectedPlaceId,
            selectedId: null,
            focusNonce: s.focusNonce + 1,
            view: 'map',
            hudHidden: false,
          }
        : { selectedPlaceId },
    ),
  toast: (toast) => set((s) => ({ toasts: [...s.toasts, { ...toast, id: ++toastId }].slice(-3) })),
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}))
