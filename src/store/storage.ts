import type { StateStorage } from 'zustand/middleware'

let paused = false
/** While paused (demo mode) nothing is written, so real data cannot be overwritten. */
export const pauseWrites = (value: boolean) => {
  paused = value
}

export const writesPaused = () => paused

/** Where the game is saved. `cloud.ts` copies it to the player's account, if there is one. */
export const hudStorage: StateStorage = {
  getItem: (key) => {
    try {
      return localStorage.getItem(key)
    } catch {
      return null
    }
  },
  setItem: (key, value) => {
    if (paused) return
    try {
      localStorage.setItem(key, value)
    } catch {
      // Private mode or full quota: keep working in memory.
    }
  },
  removeItem: (key) => {
    try {
      localStorage.removeItem(key)
    } catch {
      // Same as above.
    }
  },
}
