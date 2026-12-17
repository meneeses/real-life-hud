import { Plus, Sparkles, Star, TriangleAlert } from 'lucide-react'
import type { CSSProperties } from 'react'
import { CategoryIcon } from '../CategoryIcon'
import { CATEGORIES } from '../../config/categories'
import { formatCash, formatDay, formatTime, useT } from '../../i18n/useT'
import { openAssistant } from '../../store/assistant'
import { useCloud } from '../../store/cloud'
import { openEditor } from '../../store/editor'
import { enterDemo, selectMission } from '../../store/game'
import { useHudStore } from '../../store/useHudStore'
import { useSettings } from '../../store/useSettings'
import { useUiStore } from '../../store/useUiStore'
import type { Mission } from '../../types/hud'
import { endOfDay, useNow } from '../../utils/clock'

export function NewMissionButton() {
  const t = useT()
  return (
    <button
      type="button"
      onClick={() => openEditor()}
      className="cta flex h-[30px] items-center gap-2 rounded-md px-3 text-[14px] font-semibold whitespace-nowrap max-lg:h-10"
    >
      <Plus size={15} strokeWidth={2.2} aria-hidden />
      {t.newMission}
    </button>
  )
}

/** Needs the server, so it is left out of builds without one. */
function AssistantButton() {
  const t = useT()
  const available = useCloud((s) => s.available)
  const demo = useUiStore((s) => s.demo)
  if (!available || demo) return null
  return (
    <button
      type="button"
      onClick={openAssistant}
      className="mb-3 flex h-10 w-full shrink-0 items-center justify-center gap-2 rounded-lg border border-accent/50 font-semibold text-accent hover:bg-accent/10"
    >
      <Sparkles size={16} aria-hidden />
      {t.assistant.title}
    </button>
  )
}

export function OverdueBadge({ impact }: { impact: number }) {
  const t = useT()
  return (
    <span className="inline-flex h-5 items-center gap-1.5 rounded-[5px] border border-alert/45 bg-alert/12 px-1.5 text-[12px] font-semibold text-alert uppercase">
      <TriangleAlert size={12} fill="currentColor" stroke="#2a1c14" aria-hidden />
      {t.overdue} · +{impact}
      <Star size={11} fill="currentColor" strokeWidth={0} aria-hidden />
    </span>
  )
}

export function MissionSidebar() {
  const t = useT()
  const missions = useHudStore((s) => s.missions)
  const selectedId = useUiStore((s) => s.selectedId)
  const demo = useUiStore((s) => s.demo)
  const today = endOfDay(useNow(30_000))
  const open = missions
    .filter((m) => m.status !== 'completed')
    .sort((a, b) => a.dueAt.localeCompare(b.dueAt))
  const due = open.filter((m) => Date.parse(m.dueAt) <= today)
  const later = open.length - due.length

  return (
    <section className="panel flex max-h-full min-h-0 flex-col rounded-xl" aria-labelledby="today">
      <header className="flex h-[63px] shrink-0 items-center justify-between gap-3 border-b border-white/7 px-[17px]">
        <h2 id="today" className="hud-title truncate text-[22px]">
          {t.today.title}
        </h2>
        <NewMissionButton />
      </header>
      <div className="min-h-0 overflow-y-auto p-[17px] pt-[14px]">
        <AssistantButton />
        {due.length > 0 ? (
          <ul className="flex flex-col gap-[6px]">
            {due.map((m) => (
              <li key={m.id}>
                <MissionRow mission={m} selected={m.id === selectedId} />
              </li>
            ))}
          </ul>
        ) : (
          <div className="px-1 py-2 leading-relaxed">
            <p className="font-medium">{t.today.empty}</p>
            <p className="mt-1 text-soft">{t.today.emptyHint}</p>
            {!demo && (
              <button
                type="button"
                onClick={enterDemo}
                className="mt-3 h-10 w-full rounded-lg border border-accent/50 font-semibold text-accent hover:bg-accent/10"
              >
                {t.settings.demoOn}
              </button>
            )}
          </div>
        )}
        {later > 0 && (
          <button
            type="button"
            onClick={() => useUiStore.getState().set({ view: 'missions' })}
            className="mt-3 w-full rounded-md py-1 text-[13px] text-soft underline-offset-4 hover:text-ink hover:underline"
          >
            {t.today.later(later)}
          </button>
        )}
      </div>
    </section>
  )
}

interface RowProps {
  mission: Mission
  selected: boolean
  /** For lists that span several days. Other lists show the place instead. */
  showDay?: boolean
}

export function MissionRow({ mission: m, selected, showDay }: RowProps) {
  const lang = useSettings((s) => s.lang)
  const at = m.location
  const place = useHudStore((s) =>
    at.type === 'place' && !showDay ? s.places.find((p) => p.id === at.placeId) : undefined,
  )
  const { color } = CATEGORIES[m.category]
  return (
    <button
      type="button"
      onClick={() => selectMission(m.id)}
      aria-pressed={selected}
      style={{ '--cat': color } as CSSProperties}
      className={`flex min-h-[69px] w-full items-center gap-3 rounded-lg border px-3 text-left transition-colors ${
        selected
          ? 'border-[var(--cat)] bg-[color-mix(in_srgb,var(--cat)_13%,var(--solid))] shadow-[0_0_16px_color-mix(in_srgb,var(--cat)_24%,transparent)]'
          : 'border-line bg-inset hover:bg-white/8'
      }`}
    >
      <span className="ring-icon size-[42px] shrink-0">
        <CategoryIcon category={m.category} size={21} />
      </span>
      <span className="min-w-0">
        <span className="block truncate text-[15px] font-medium">{m.title}</span>
        <span className="mt-1 block truncate text-[13.5px] text-soft">
          {m.status === 'overdue' ? (
            <OverdueBadge impact={m.wantedImpact} />
          ) : (
            <>
              {showDay && `${formatDay(m.dueAt, lang)}, `}
              {formatTime(m.dueAt)} · <span className="text-money">+{formatCash(m.rewardCash)}</span>
              {place && ` · ${place.name}`}
            </>
          )}
        </span>
      </span>
    </button>
  )
}
