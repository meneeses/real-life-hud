import { useSettings } from '../store/useSettings'
import type { Lang } from '../types/hud'
import { en, type Dict } from './en'
import { pt } from './pt'

const DICTS: Record<Lang, Dict> = { en, pt }
export const LOCALES: Record<Lang, string> = { en: 'en-US', pt: 'pt-BR' }

export const useT = () => DICTS[useSettings((s) => s.lang)]
/** For code that runs outside React. */
export const getT = () => DICTS[useSettings.getState().lang]

/** In-game currency: same format in every language. */
export const formatCash = (value: number) => `$${value.toLocaleString('en-US')}`

export const formatTime = (time: number | string) =>
  new Date(time).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })

export const formatDay = (time: number | string, lang: Lang) =>
  new Date(time).toLocaleDateString(LOCALES[lang], {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  })

export const formatDate = (time: number | string, lang: Lang) =>
  new Date(time).toLocaleDateString(LOCALES[lang], { day: 'numeric', month: 'short', year: 'numeric' })

export const formatShortDate = (time: number, lang: Lang) =>
  new Date(time).toLocaleDateString(LOCALES[lang], { day: 'numeric', month: 'numeric' })

export const formatWeekday = (time: number, lang: Lang) =>
  new Date(time).toLocaleDateString(LOCALES[lang], { weekday: 'short' }).replace('.', '')
