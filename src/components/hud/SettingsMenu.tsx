import {
  CircleUserRound,
  Cloud,
  CloudOff,
  Crosshair,
  LocateFixed,
  Play,
  Settings,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { THEME_IDS, THEMES } from '../../config/themes'
import { useT } from '../../i18n/useT'
import { useCloud } from '../../store/cloud'
import { toggleDemo } from '../../store/game'
import { useSettings } from '../../store/useSettings'
import { useUiStore } from '../../store/useUiStore'
import { AccountPanel } from './AccountPanel'
import { useLocate } from './useLocate'

const popover =
  'popover absolute top-full right-0 z-30 mt-2 rounded-xl border border-line bg-solid p-3 shadow-2xl lg:right-auto lg:left-0'

export function SettingsMenu() {
  const t = useT()
  const { lang, theme, sound, set } = useSettings()
  const demo = useUiStore((s) => s.demo)
  const { available, account, status } = useCloud()
  const [open, setOpen] = useState<'settings' | 'account' | null>(null)
  const close = () => setOpen(null)
  const { locating, locateBase } = useLocate()
  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const accountTrigger = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    const onPointer = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(null)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.stopPropagation()
      setOpen(null)
      ;(open === 'account' ? accountTrigger : trigger).current?.focus()
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey, true)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey, true)
    }
  }, [open])

  const item = 'flex min-h-9 w-full items-center gap-2.5 rounded-md px-2 text-left hover:bg-white/8'
  const AccountIcon = !account ? CircleUserRound : status === 'saved' || status === 'saving' ? Cloud : CloudOff
  const accountLabel = account ? `${t.account.label}: ${t.account.status[status]}` : t.account.title

  return (
    <div ref={root} className="relative">
      <div className="glass flex h-12 items-center gap-0.5 rounded-[10px] px-2 lg:h-[59px]">
        <button
          type="button"
          className="icon-btn"
          aria-label={sound ? t.settings.mute : t.settings.unmute}
          title={sound ? t.settings.mute : t.settings.unmute}
          onClick={() => set({ sound: !sound })}
        >
          {sound ? <Volume2 size={18} /> : <VolumeX size={18} />}
        </button>
        <button
          type="button"
          className="icon-btn text-[13px] font-semibold"
          aria-label={t.settings.switchLang}
          title={t.settings.switchLang}
          onClick={() => set({ lang: lang === 'en' ? 'pt' : 'en' })}
        >
          {lang.toUpperCase()}
        </button>
        {available && !demo && (
          <button
            ref={accountTrigger}
            type="button"
            className="icon-btn"
            aria-label={accountLabel}
            title={accountLabel}
            aria-expanded={open === 'account'}
            onClick={() => setOpen(open === 'account' ? null : 'account')}
          >
            <AccountIcon size={18} />
          </button>
        )}
        <button
          ref={trigger}
          type="button"
          className="icon-btn"
          aria-label={t.settings.open}
          title={t.settings.open}
          aria-expanded={open === 'settings'}
          onClick={() => setOpen(open === 'settings' ? null : 'settings')}
        >
          <Settings size={18} />
        </button>
      </div>

      {open === 'account' && (
        <div className={`${popover} w-72`}>
          <AccountPanel itemClass={item} close={close} />
        </div>
      )}
      {open === 'settings' && (
        <div className={`${popover} w-64`}>
          <fieldset>
            <legend className="mb-1 px-2 text-[13px] text-soft">{t.settings.skin}</legend>
            {THEME_IDS.map((id) => (
              <label key={id} className={`${item} ${theme === id ? 'bg-white/8' : ''}`}>
                <input
                  type="radio"
                  name="skin"
                  className="accent-[var(--accent)]"
                  checked={theme === id}
                  onChange={() => set({ theme: id })}
                />
                {THEMES[id].name}
                <span className="ml-auto flex gap-1" aria-hidden>
                  {THEMES[id].swatch.map((c) => (
                    <span key={c} className="size-3 rounded-full" style={{ background: c }} />
                  ))}
                </span>
              </label>
            ))}
          </fieldset>
          {!demo && (
            <div className="mt-3 border-t border-line pt-3">
              <p className="mb-1 px-2 text-[13px] text-soft">{t.settings.base}</p>
              <button type="button" className={item} disabled={locating} onClick={locateBase}>
                <LocateFixed size={16} aria-hidden />
                {locating ? t.location.locating : t.location.use}
              </button>
              <button
                type="button"
                className={item}
                onClick={() => {
                  close()
                  useUiStore.getState().set({ picking: 'base', view: 'map' })
                }}
              >
                <Crosshair size={16} aria-hidden />
                {t.location.pick}
              </button>
            </div>
          )}
          <div className="mt-3 border-t border-line pt-3">
            <button
              type="button"
              className={item}
              onClick={() => {
                close()
                toggleDemo()
              }}
            >
              <Play size={16} aria-hidden />
              {demo ? t.settings.demoOff : t.settings.demoOn}
              <kbd className="ml-auto font-sans text-[12px] text-soft">Shift D</kbd>
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
