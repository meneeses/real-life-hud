import { create } from 'zustand'
import type { MissionDraft, View } from '../types/hud'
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
}

interface UiState {
  view: View
  selectedId: string | null
  /** Changes on every focus request, so re-selecting a mission flies to it again. */
  focusNonce: number
  hudHidden: boolean
  /** The map is zoomed out to a region or the whole globe. */
  farView: boolean
  editor: Editor | null
  picking: 'mission' | 'base' | null
  celebration: CompletionResult | null
  demo: boolean
  toasts: Toast[]
}

interface UiStore extends UiState {
  set: (patch: Partial<UiState>) => void
  select: (id: string | null) => void
  toast: (toast: Omit<Toast, 'id'>) => void
  dismissToast: (id: number) => void
}

let toastId = 0

export const useUiStore = create<UiStore>()((set) => ({
  view: 'map',
  selectedId: null,
  focusNonce: 0,
  hudHidden: false,
  farView: false,
  editor: null,
  picking: null,
  celebration: null,
  demo: false,
  toasts: [],
  set: (patch) => set(patch),
  select: (selectedId) =>
    set((s) =>
      selectedId
        ? { selectedId, focusNonce: s.focusNonce + 1, view: 'map', hudHidden: false }
        : { selectedId },
    ),
  toast: (toast) => set((s) => ({ toasts: [...s.toasts, { ...toast, id: ++toastId }].slice(-3) })),
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}))
