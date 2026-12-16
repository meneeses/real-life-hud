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
        <FastForward size={15} aria-hidden /> {t.demo.advance}
      </button>
      <button type="button" className={btn} onClick={forceOverdue}>
        <Siren size={15} aria-hidden /> {t.demo.late}
      </button>
      <button type="button" className={btn} onClick={enterDemo} aria-label={t.demo.reset} title={t.demo.reset}>
        <RotateCcw size={15} aria-hidden />
      </button>
      <button type="button" className={btn} onClick={exitDemo}>
        <X size={15} aria-hidden /> {t.demo.exit}
      </button>
    </div>
  )
}
