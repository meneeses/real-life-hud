import { Star } from 'lucide-react'
import { animate } from 'motion'
import { useEffect, useRef } from 'react'
import { formatTime, formatWeekday, useT } from '../../i18n/useT'
import { useHudStore } from '../../store/useHudStore'
import { useSettings } from '../../store/useSettings'
import { useNow } from '../../utils/clock'
import { levelProgress, MAX_STARS, wantedStars } from '../../utils/wantedEngine'

const gameCash = (value: number) => `$ ${Math.round(value).toLocaleString('en-US')}`

/** Counts up when money comes in. */
function Cash({ value }: { value: number }) {
  const t = useT()
  const el = useRef<HTMLSpanElement>(null)
  const shown = useRef(value)
  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const controls = animate(shown.current, value, {
      duration: reduced || shown.current === value ? 0 : 1.1,
      ease: 'easeOut',
      onUpdate: (v) => {
        shown.current = v
        if (el.current) el.current.textContent = gameCash(v)
      },
    })
    return () => controls.stop()
  }, [value])
  return (
    <p className="text-[34px] text-money lg:text-[50px]">
      <span className="sr-only">{t.status.cash(gameCash(value))}</span>
      <span ref={el} aria-hidden />
    </p>
  )
}

export function StatusCluster() {
  const t = useT()
  const lang = useSettings((s) => s.lang)
  const time = useNow()
  const { missions, player } = useHudStore()
  const stars = wantedStars(missions, player.residualHeat)
  const { level, progress } = levelProgress(player.xp)
  const levelText = t.status.level(level, Math.round(progress * 100))

  return (
    <section
      aria-label={t.status.label}
      className="hud-shadow pointer-events-none flex flex-col items-end text-right"
    >
      <div className="hud-title tabular-nums">
        <p className="text-[28px] lg:text-[43px]">
          {formatWeekday(time, lang)} {formatTime(time)}
        </p>
        <div className="mt-1 lg:mt-2.5">
          <Cash value={player.cash} />
        </div>
      </div>
      <p className="mt-3 hidden text-[13px] font-medium text-soft uppercase lg:mt-2 lg:block">
        {t.status.focus}
      </p>
      <div
        role="progressbar"
        aria-label={levelText}
        aria-valuenow={Math.round(progress * 100)}
        title={levelText}
        className="xp-bar mt-2 lg:mt-1 w-36 lg:w-[268px]"
      >
        <div className="xp-fill" style={{ width: `${progress * 100}%` }} />
        <div className="xp-ticks" />
      </div>
      <p className="mt-3.5 hidden text-[13px] font-medium text-soft uppercase lg:block">
        {t.status.wanted}
      </p>
      <div
        role="img"
        aria-label={t.status.stars(stars)}
        data-testid="wanted"
        data-stars={stars}
        className="mt-2 flex gap-1 lg:mt-1 lg:gap-[5px]"
      >
        {Array.from({ length: MAX_STARS }, (_, i) => (
          <Star
            key={i}
            strokeWidth={1.5}
            className={`size-5 lg:size-[27px] ${i < stars ? 'star-on' : 'star-off'}`}
          />
        ))}
      </div>
    </section>
  )
}
