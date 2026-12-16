import { useState } from 'react'
import { getT } from '../../i18n/useT'
import { setBase } from '../../store/game'
import { useUiStore } from '../../store/useUiStore'
import { locate } from '../../utils/location'

export function useLocate() {
  const [locating, setLocating] = useState(false)
  const locateBase = async () => {
    setLocating(true)
    const result = await locate()
    setLocating(false)
    const ui = useUiStore.getState()
    if (ui.demo) return // The demo was opened while the browser was asking.
    if (typeof result === 'string') ui.toast({ tone: 'alert', text: getT().location[result] })
    else setBase(result, 'gps')
  }
  return { locating, locateBase }
}
