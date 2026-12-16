import { Crosshair, Map as MapIcon, MapPin, MapPinPlus, Plus } from 'lucide-react'
import { useState, type CSSProperties, type ReactNode } from 'react'
import { CategoryIcon } from '../CategoryIcon'
import { CATEGORIES, CATEGORY_IDS } from '../../config/categories'
import { PLACE_KINDS } from '../../config/places'
import { formatCash, formatDay, formatTime, useT } from '../../i18n/useT'
import { newMissionAt, startNewPlace } from '../../store/editor'
import { selectMission, selectPlace } from '../../store/game'
import { useHudStore } from '../../store/useHudStore'
import { useSettings } from '../../store/useSettings'
import type { Mission, MissionCategory, Place } from '../../types/hud'
import { groupByPlace } from '../../utils/places'
import { PlaceIcon } from '../PlaceIcon'
import { NewMissionButton, OverdueBadge } from '../hud/MissionSidebar'
import { ViewPanel } from './ViewPanel'

const FILTERS = {
  open: (m: Mission) => m.status !== 'completed',
  overdue: (m: Mission) => m.status === 'overdue',
  completed: (m: Mission) => m.status === 'completed',
  all: () => true,
}
type Filter = keyof typeof FILTERS
const GROUPINGS = ['place', 'category', 'deadline'] as const
type Grouping = (typeof GROUPINGS)[number]

/** Open missions by deadline, then finished ones, latest first. */
function byRelevance(a: Mission, b: Mission) {
  if (a.completedAt && b.completedAt) return b.completedAt.localeCompare(a.completedAt)
  if (a.completedAt || b.completedAt) return a.completedAt ? 1 : -1
  return a.dueAt.localeCompare(b.dueAt)
}

export function MissionsView() {
  const t = useT()
  const { missions, places } = useHudStore()
  const [grouping, setGrouping] = useState<Grouping>('place')
  const [filter, setFilter] = useState<Filter>('open')
  const [category, setCategory] = useState<MissionCategory | ''>('')
  const list = missions
    .filter((m) => FILTERS[filter](m) && (!category || m.category === category))
    .sort(byRelevance)
  // Places stay listed while empty, so there is somewhere to add the next mission.
  const showEmptyPlaces = grouping === 'place' && filter === 'open' && !category && places.length > 0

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
        <div className="flex gap-2">
        <select
          aria-label={t.missions.groupBy}
          className="h-10 rounded-lg border border-line bg-solid px-2.5 text-[13px]"
          value={grouping}
          onChange={(e) => setGrouping(e.target.value as Grouping)}
        >
          {GROUPINGS.map((g) => (
            <option key={g} value={g}>
              {t.missions.groupings[g]}
            </option>
          ))}
        </select>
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
      </div>
      {list.length === 0 && !showEmptyPlaces && <p className="py-8 text-center text-soft">{t.missions.empty}</p>}
      {grouping === 'deadline' && <MissionList missions={list} />}
      {grouping === 'category' &&
        CATEGORY_IDS.map((id) => {
          const own = list.filter((m) => m.category === id)
          if (own.length === 0) return null
          return (
            <section key={id} className="mb-5" aria-label={t.categories[id]}>
              <GroupHeading
                count={own.length}
                color={CATEGORIES[id].color}
                icon={<CategoryIcon category={id} size={17} />}
              >
                {t.categories[id]}
              </GroupHeading>
              <MissionList missions={own} />
            </section>
          )
        })}
      {grouping === 'place' &&
        groupByPlace(list, places).map(({ key, place, missions: own }) => {
          if (own.length === 0 && !(place && showEmptyPlaces)) return null
          if (place) return <PlaceGroup key={key} place={place} missions={own} />
          const name = key === 'base' ? t.form.atBase : t.places.loose
          const Icon = key === 'base' ? Crosshair : MapPin
          return (
            <section key={key} className="mb-5" aria-label={name}>
              <GroupHeading count={own.length} color="var(--soft)" icon={<Icon size={17} />}>
                {name}
              </GroupHeading>
              <MissionList missions={own} />
            </section>
          )
        })}
      {grouping === 'place' && (
        <button
          type="button"
          onClick={startNewPlace}
          className="flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-dashed border-white/20 font-medium text-soft hover:border-accent/60 hover:text-ink"
        >
          <MapPinPlus size={16} aria-hidden />
          {t.places.add}
        </button>
      )}
    </ViewPanel>
  )
}

function PlaceGroup({ place, missions }: { place: Place; missions: Mission[] }) {
  const t = useT()
  const { name, kind } = place
  return (
    <section className="mb-5" aria-label={name}>
      <GroupHeading
        count={missions.length}
        color={PLACE_KINDS[kind].color}
        icon={<PlaceIcon kind={kind} size={17} />}
        action={
          <>
            <button
              type="button"
              className="icon-btn"
              aria-label={t.places.showOnMap(name)}
              title={t.places.showOnMap(name)}
              onClick={() => selectPlace(place.id)}
            >
              <MapIcon size={16} />
            </button>
            <button
              type="button"
              className="icon-btn"
              aria-label={t.places.addTo(name)}
              title={t.places.addTo(name)}
              onClick={() => newMissionAt(place)}
            >
              <Plus size={17} />
            </button>
          </>
        }
      >
        {name}
      </GroupHeading>
      {missions.length > 0 ? (
        <MissionList missions={missions} />
      ) : (
        <p className="px-2 py-2.5 text-[13px] text-soft">{t.missions.empty}</p>
      )}
    </section>
  )
}

interface HeadingProps {
  icon: ReactNode
  color: string
  count: number
  action?: ReactNode
  children: string
}

function GroupHeading({ icon, color, count, action, children }: HeadingProps) {
  return (
    <div
      className="flex min-h-10 items-center gap-2.5 border-b pl-2"
      style={{ borderColor: `color-mix(in srgb, ${color} 45%, transparent)` }}
    >
      <span style={{ color }}>{icon}</span>
      <h3 className="truncate text-[15px] font-semibold">{children}</h3>
      <span className="text-[13px] text-soft tabular-nums">{count}</span>
      <div className="ml-auto flex">{action}</div>
    </div>
  )
}

function MissionList({ missions }: { missions: Mission[] }) {
  return (
    <ul className="divide-y divide-white/8">
      {missions.map((m) => (
        <MissionItem key={m.id} mission={m} />
      ))}
    </ul>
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
