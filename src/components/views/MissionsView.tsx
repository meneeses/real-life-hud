import { useState, type CSSProperties } from 'react'
import { CategoryIcon } from '../CategoryIcon'
import { CATEGORIES, CATEGORY_IDS } from '../../config/categories'
import { formatCash, formatDay, formatTime, useT } from '../../i18n/useT'
import { selectMission } from '../../store/game'
import { useHudStore } from '../../store/useHudStore'
import { useSettings } from '../../store/useSettings'
import type { Mission, MissionCategory } from '../../types/hud'
import { NewMissionButton, OverdueBadge } from '../hud/MissionSidebar'
import { ViewPanel } from './ViewPanel'

const FILTERS = {
  open: (m: Mission) => m.status !== 'completed',
  overdue: (m: Mission) => m.status === 'overdue',
  completed: (m: Mission) => m.status === 'completed',
  all: () => true,
}
type Filter = keyof typeof FILTERS

/** Open missions by deadline, then finished ones, latest first. */
function byRelevance(a: Mission, b: Mission) {
  if (a.completedAt && b.completedAt) return b.completedAt.localeCompare(a.completedAt)
  if (a.completedAt || b.completedAt) return a.completedAt ? 1 : -1
  return a.dueAt.localeCompare(b.dueAt)
}

export function MissionsView() {
  const t = useT()
  const missions = useHudStore((s) => s.missions)
  const [filter, setFilter] = useState<Filter>('open')
  const [category, setCategory] = useState<MissionCategory | ''>('')
  const list = missions
    .filter((m) => FILTERS[filter](m) && (!category || m.category === category))
    .sort(byRelevance)

  return (
    <ViewPanel title={t.missions.title} action={<NewMissionButton />}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div
          role="group"
          aria-label={t.missions.filterLabel}
          className="flex rounded-lg border border-line p-0.5"
        >
          {(Object.keys(FILTERS) as Filter[]).map((f) => (
            <button
              key={f}
              type="button"
              aria-pressed={filter === f}
              onClick={() => setFilter(f)}
              className="h-9 rounded-md px-3 text-[13px] text-soft hover:text-ink aria-pressed:bg-white/10 aria-pressed:text-ink"
            >
              {t.missions.filters[f]}
            </button>
          ))}
        </div>
        <select
          aria-label={t.form.category}
          className="h-10 rounded-lg border border-line bg-solid px-2.5 text-[13px]"
          value={category}
          onChange={(e) => setCategory(e.target.value as MissionCategory | '')}
        >
          <option value="">{t.missions.allCategories}</option>
          {CATEGORY_IDS.map((id) => (
            <option key={id} value={id}>
              {t.categories[id]}
            </option>
          ))}
        </select>
      </div>
      {list.length === 0 && <p className="py-8 text-center text-soft">{t.missions.empty}</p>}
      <ul className="divide-y divide-white/8">
        {list.map((m) => (
          <MissionItem key={m.id} mission={m} />
        ))}
      </ul>
    </ViewPanel>
  )
}

function MissionItem({ mission: m }: { mission: Mission }) {
  const t = useT()
  const lang = useSettings((s) => s.lang)
  const { color } = CATEGORIES[m.category]
  const done = m.status === 'completed'
  const when = (iso: string) => `${formatDay(iso, lang)}, ${formatTime(iso)}`
  const row = 'flex min-h-[58px] w-full items-center gap-3 rounded-md px-2 py-2 text-left'
  const content = (
    <>
      <span
        className={`ring-icon size-9 shrink-0 ${done ? 'opacity-55' : ''}`}
        style={{ '--cat': color } as CSSProperties}
      >
        <CategoryIcon category={m.category} size={18} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">{m.title}</span>
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-soft">
          {done ? t.missions.done(when(m.completedAt!)) : when(m.dueAt)}
          {m.status === 'overdue' && <OverdueBadge impact={m.wantedImpact} />}
        </span>
      </span>
      <span className={`w-14 text-right font-medium tabular-nums ${done ? 'text-soft' : 'text-money'}`}>
        {formatCash(m.rewardCash)}
      </span>
    </>
  )
  return (
    <li>
      {done ? (
        <div className={row}>{content}</div>
      ) : (
        <button type="button" className={`${row} hover:bg-white/6`} onClick={() => selectMission(m.id)}>
          {content}
        </button>
      )}
    </li>
  )
}
