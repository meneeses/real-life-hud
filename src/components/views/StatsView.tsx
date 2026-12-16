import { CATEGORIES } from '../../config/categories'
import { formatShortDate, useT } from '../../i18n/useT'
import { useHudStore } from '../../store/useHudStore'
import { useSettings } from '../../store/useSettings'
import { useNow } from '../../utils/clock'
import { completedByCategory, onTimeRate, weeklyStats, type WeekStats } from '../../utils/stats'
import { CategoryIcon } from '../CategoryIcon'
import { ViewPanel } from './ViewPanel'

const SERIES = [
  { key: 'onTime', color: 'var(--chart-on-time)' },
  { key: 'late', color: 'var(--chart-late)' },
] as const

const CARD = 'rounded-lg border border-line bg-inset p-4'

export function StatsView() {
  const t = useT()
  const now = useNow(15_000)
  const missions = useHudStore((s) => s.missions)
  const { onTime, total, percent } = onTimeRate(missions, now)

  return (
    <ViewPanel title={t.stats.title}>
      {percent === null ? (
        <div className="py-8 text-center">
          <p className="font-medium">{t.stats.empty}</p>
          <p className="mt-1 text-[13px] text-soft">{t.stats.emptyHint}</p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <section className={CARD} aria-labelledby="stats-rate">
            <h3 id="stats-rate" className="font-medium">
              {t.stats.rate}
            </h3>
            <div className="mt-2 flex items-center gap-4">
              <p data-testid="on-time-rate" className="hud-title text-[46px]">
                {percent}%
              </p>
              <div className="min-w-0 flex-1">
                <div className="h-2.5 overflow-hidden rounded-full bg-white/10" aria-hidden>
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${percent}%`, background: 'var(--chart-on-time)' }}
                  />
                </div>
                <p className="mt-1.5 text-[13px] text-soft">{t.stats.rateDetail(onTime, total)}</p>
              </div>
            </div>
          </section>
          <WeeklyChart weeks={weeklyStats(missions, now)} />
          <CategoryChart counts={completedByCategory(missions)} />
        </div>
      )}
    </ViewPanel>
  )
}

function WeeklyChart({ weeks }: { weeks: WeekStats[] }) {
  const t = useT()
  const lang = useSettings((s) => s.lang)
  const max = Math.max(1, ...weeks.map((w) => w.onTime + w.late))
  const name = (w: WeekStats) =>
    w === weeks.at(-1) ? t.stats.thisWeek : t.stats.weekOf(formatShortDate(w.start, lang))

  return (
    <section className={CARD} aria-labelledby="stats-weekly">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h3 id="stats-weekly" className="font-medium">
          {t.stats.weekly}
        </h3>
        <ul className="flex gap-4 text-[13px] text-soft">
          {SERIES.map(({ key, color }) => (
            <li key={key} className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-[3px]" style={{ background: color }} aria-hidden />
              {t.stats[key]}
            </li>
          ))}
        </ul>
      </div>

      <ul className="mt-4 grid grid-cols-6">
        {weeks.map((w, i) => {
          const total = w.onTime + w.late
          // The outer tooltips open inward, so they never leave the panel.
          const side = i < 2 ? 'left-0' : i > 3 ? 'right-0' : 'left-1/2 -translate-x-1/2'
          return (
            <li key={w.start} className="group relative rounded-md hover:bg-white/5">
              <div
                role="img"
                tabIndex={0}
                aria-label={`${name(w)}. ${t.stats.onTime}: ${w.onTime}. ${t.stats.late}: ${w.late}.`}
                className="rounded-md"
              >
                <div className="flex h-[132px] flex-col items-center justify-end gap-0.5 border-b border-white/20">
                  {total > 0 && <span className="mb-0.5 text-[13px] tabular-nums">{total}</span>}
                  {/* Late sits on top; the gap keeps the two apart without relying on color. */}
                  {[SERIES[1], SERIES[0]].map(({ key, color }) =>
                    w[key] ? (
                      <div
                        key={key}
                        className="w-6 first-of-type:rounded-t-[4px]"
                        style={{ height: `${(w[key] / max) * 104}px`, background: color }}
                      />
                    ) : null,
                  )}
                </div>
                <p className="pt-1.5 text-center text-[12px] text-soft tabular-nums">
                  {formatShortDate(w.start, lang)}
                </p>
              </div>
              <div
                aria-hidden
                className={`pointer-events-none absolute bottom-full z-10 mb-1 hidden rounded-md border border-line bg-solid px-3 py-2 text-[13px] whitespace-nowrap shadow-xl group-focus-within:block group-hover:block ${side}`}
              >
                <p className="mb-1 text-soft">{name(w)}</p>
                {SERIES.map(({ key, color }) => (
                  <p key={key} className="flex items-center gap-1.5">
                    <span className="size-2 rounded-[2px]" style={{ background: color }} />
                    <span className="font-medium tabular-nums">{w[key]}</span> {t.stats[key]}
                  </p>
                ))}
              </div>
            </li>
          )
        })}
      </ul>

      <p className="mt-3 text-[13px] text-soft">{t.stats.weeklyNote}</p>
      <details className="mt-2 text-[13px]">
        <summary className="w-fit cursor-pointer text-soft hover:text-ink">{t.stats.table}</summary>
        <table className="mt-2 w-full tabular-nums">
          <thead className="text-soft">
            <tr>
              <th className="py-1 text-left font-normal">{t.stats.week}</th>
              <th className="py-1 text-right font-normal">{t.stats.onTime}</th>
              <th className="py-1 text-right font-normal">{t.stats.late}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/8">
            {weeks.map((w) => (
              <tr key={w.start}>
                <td className="py-1">{formatShortDate(w.start, lang)}</td>
                <td className="py-1 text-right">{w.onTime}</td>
                <td className="py-1 text-right">{w.late}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  )
}

function CategoryChart({ counts }: { counts: ReturnType<typeof completedByCategory> }) {
  const t = useT()
  const max = Math.max(1, ...counts.map((c) => c.count))
  return (
    <section className={CARD} aria-labelledby="stats-category">
      <h3 id="stats-category" className="font-medium">
        {t.stats.byCategory}
      </h3>
      <ul className="mt-3 flex flex-col gap-2.5">
        {counts.map(({ category, count }) => {
          const { color } = CATEGORIES[category]
          return (
            <li key={category} className="flex items-center gap-2.5 text-[13px]">
              <span style={{ color }}>
                <CategoryIcon category={category} size={17} />
              </span>
              <span className="w-16 shrink-0">{t.categories[category]}</span>
              <span className="flex flex-1 items-center gap-2">
                <span
                  className="h-3 rounded-r-[4px]"
                  style={{ width: `${(count / max) * 88}%`, background: color }}
                  aria-hidden
                />
                <span className="tabular-nums">{count}</span>
              </span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
