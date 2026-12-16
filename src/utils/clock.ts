import { useEffect, useState } from 'react'

/** Single source of time, so demo mode can move the clock for the whole app. */
let offset = 0
const listeners = new Set<() => void>()

export const now = () => Date.now() + offset

export function setClockOffset(ms: number) {
  offset = ms
  listeners.forEach((notify) => notify())
}

export const advanceClock = (ms: number) => setClockOffset(offset + ms)

export function useNow(intervalMs = 1000) {
  const [time, setTime] = useState(now)
  useEffect(() => {
    const update = () => setTime(now())
    const id = setInterval(update, intervalMs)
    listeners.add(update)
    return () => {
      clearInterval(id)
      listeners.delete(update)
    }
  }, [intervalMs])
  return time
}

export function endOfDay(time: number) {
  const d = new Date(time)
  d.setHours(23, 59, 59, 999)
  return d.getTime()
}
