import { BarChart3, ListChecks, Map as MapIcon, Trophy, type LucideIcon } from 'lucide-react'
import { useT } from '../../i18n/useT'
import { useUiStore } from '../../store/useUiStore'
import type { View } from '../../types/hud'
import { Logo } from './Logo'
import { SettingsMenu } from './SettingsMenu'

const TABS: { id: View; icon: LucideIcon; isNew?: boolean }[] = [
  { id: 'map', icon: MapIcon },
  { id: 'missions', icon: ListChecks },
  { id: 'achievements', icon: Trophy },
  { id: 'stats', icon: BarChart3, isNew: true },
]

const go = (view: View) => useUiStore.getState().set({ view, hudHidden: false })

export function TopNavBar() {
  const t = useT()
  const view = useUiStore((s) => s.view)
  return (
    <header className="flex items-stretch justify-between gap-2 lg:justify-start lg:gap-3">
      <div className="glass flex h-12 items-center rounded-[10px] px-3 lg:h-[59px] lg:px-[18px]">
        <Logo />
        <span className="hud-title ml-2.5 text-[21px] whitespace-nowrap lg:text-[27px]">{t.brand}</span>
        <nav
          aria-label={t.nav.label}
          className="ml-[18px] hidden h-11 items-center gap-1 border-l border-line pl-2 lg:flex"
        >
          {TABS.map(({ id, isNew }) => (
            <button
              key={id}
              type="button"
              onClick={() => go(id)}
              aria-current={view === id ? 'page' : undefined}
              className={`flex h-9 items-center gap-2 rounded-md px-2.5 text-[13.5px] font-medium tracking-[0.02em] uppercase transition-colors hover:text-ink ${view === id ? 'text-ink' : 'text-soft'}`}
            >
              {t.nav[id]}
              {isNew && (
                <span className="rounded-md bg-white/12 px-2 py-0.5 text-[12px] tracking-normal text-ink/80 normal-case">
                  {t.nav.isNew}
                </span>
              )}
            </button>
          ))}
        </nav>
      </div>
      <SettingsMenu />
    </header>
  )
}

/** Phone and tablet navigation. */
export function BottomTabs() {
  const t = useT()
  const view = useUiStore((s) => s.view)
  return (
    <nav aria-label={t.nav.label} className="glass grid grid-cols-4 rounded-xl p-1 lg:hidden">
      {TABS.map(({ id, icon: Icon }) => (
        <button
          key={id}
          type="button"
          onClick={() => go(id)}
          aria-current={view === id ? 'page' : undefined}
          className={`flex min-h-12 flex-col items-center justify-center gap-1 rounded-lg text-[11px] font-medium ${view === id ? 'bg-white/8 text-ink' : 'text-soft'}`}
        >
          <Icon size={19} strokeWidth={1.8} aria-hidden />
          {t.nav[id]}
        </button>
      ))}
    </nav>
  )
}
