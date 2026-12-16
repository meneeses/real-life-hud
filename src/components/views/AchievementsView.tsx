import { Banknote, Lock, ShieldCheck, Timer, type LucideIcon } from 'lucide-react'
import { formatCash, formatDate, useT } from '../../i18n/useT'
import { useHudStore } from '../../store/useHudStore'
import { useSettings } from '../../store/useSettings'
import type { AchievementId } from '../../types/hud'
import { ACHIEVEMENT_IDS, achievementProgress } from '../../utils/achievements'
import { useNow } from '../../utils/clock'
import { ViewPanel } from './ViewPanel'

const ICONS: Record<AchievementId, LucideIcon> = {
  clean: ShieldCheck,
  speedrunner: Timer,
  legend: Banknote,
}

export function AchievementsView() {
  const t = useT()
  const lang = useSettings((s) => s.lang)
  const { missions, player, achievements } = useHudStore()
  const progress = achievementProgress(missions, player, useNow(15_000))
  const unlocked = ACHIEVEMENT_IDS.filter((id) => achievements[id]).length

  return (
    <ViewPanel
      title={t.achievements.title}
      action={
        <span className="text-[13px] text-soft">
          {t.achievements.count(unlocked, ACHIEVEMENT_IDS.length)}
        </span>
      }
    >
      <ul className="flex flex-col gap-2">
        {ACHIEVEMENT_IDS.map((id) => {
          const { name, how, progress: describe } = t.achievements.items[id]
          const { value, goal } = progress[id]
          const date = achievements[id]
          const Icon = date ? ICONS[id] : Lock
          const format = id === 'legend' ? formatCash : (n: number) => `${Math.floor(n)}`
          const text = describe(format(value), format(goal))
          return (
            <li
              key={id}
              data-testid={`achievement-${id}`}
              data-unlocked={Boolean(date)}
              className={`flex items-center gap-3.5 rounded-lg border bg-inset p-3.5 ${date ? 'border-accent/45' : 'border-line'}`}
            >
              <span
                className={`grid size-12 shrink-0 place-items-center rounded-full ${date ? 'cta' : 'border border-dashed border-soft/60 text-soft'}`}
              >
                <Icon size={date ? 23 : 18} aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <h3 className="text-[15px] font-medium">{name}</h3>
                <p className="text-[13px] text-soft">{how}</p>
                {date ? (
                  <p className="mt-1.5 text-[13px] font-medium text-accent">
                    {t.achievements.unlockedOn(formatDate(date, lang))}
                  </p>
                ) : (
                  <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
                    <div
                      role="progressbar"
                      aria-label={t.achievements.progressOf(name)}
                      aria-valuemin={0}
                      aria-valuemax={goal}
                      aria-valuenow={value}
                      aria-valuetext={text}
                      className="h-2 min-w-32 flex-1 overflow-hidden rounded-full bg-white/10"
                    >
                      <div
                        className="h-full rounded-full bg-accent transition-[width] duration-500"
                        style={{ width: `${(value / goal) * 100}%` }}
                      />
                    </div>
                    <span className="text-[13px] text-soft tabular-nums">{text}</span>
                  </div>
                )}
              </div>
            </li>
          )
        })}
      </ul>
    </ViewPanel>
  )
}
