import { FastForward, RotateCcw, Siren, X } from 'lucide-react'
import { useT } from '../../i18n/useT'
import { advanceDemo, enterDemo, exitDemo, forceOverdue } from '../../store/game'

export function DemoControls() {
  const t = useT()
  const btn =
    'flex h-9 items-center gap-1.5 rounded-md px-2.5 text-[13px] font-medium whitespace-nowrap text-soft hover:bg-white/8 hover:text-ink'
  return (
    <div role="group" aria-label={t.demo.label} className="glass flex items-center rounded-lg p-1">
      <button type="button" className={btn} onClick={() => advanceDemo(30)} title={t.demo.advanceLabel}>
        <FastForward size={15} aria-hidden /> <span className="max-sm:sr-only">{t.demo.advance}</span>
      </button>
      <button type="button" className={btn} onClick={forceOverdue} title={t.demo.late}>
        <Siren size={15} aria-hidden /> <span className="max-sm:sr-only">{t.demo.late}</span>
      </button>
      <button type="button" className={btn} onClick={enterDemo} aria-label={t.demo.reset} title={t.demo.reset}>
        <RotateCcw size={15} aria-hidden />
      </button>
      <button type="button" className={btn} onClick={exitDemo} title={t.demo.exit}>
        <X size={15} aria-hidden /> <span className="max-sm:sr-only">{t.demo.exit}</span>
      </button>
    </div>
  )
}
