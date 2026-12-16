import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Lang, ThemeId } from '../types/hud'

interface Settings {
  lang: Lang
  theme: ThemeId
  sound: boolean
  locationPromptDismissed: boolean
  set: (patch: Partial<Omit<Settings, 'set'>>) => void
}

export const useSettings = create<Settings>()(
  persist(
    (set) => ({
      lang: 'en',
      theme: 'vice-neon',
      sound: true,
      locationPromptDismissed: false,
      set: (patch) => set(patch),
    }),
    { name: 'hud-settings', version: 1 },
  ),
)
