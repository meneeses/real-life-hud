import { Navigation, Pencil, Star, Trash2, X } from 'lucide-react'
import { CATEGORIES } from '../../config/categories'
import { PLACE_KINDS } from '../../config/places'
import { formatCash, useT } from '../../i18n/useT'
import { editMission } from '../../store/editor'
import { finishMission, removeMission, selectMission, selectPlace } from '../../store/game'
import { useHudStore } from '../../store/useHudStore'
import type { Mission } from '../../types/hud'
import { starsIfCompleted } from '../../utils/wantedEngine'
import { PlaceIcon } from '../PlaceIcon'

export function MissionDetailCard({ mission: m }: { mission: Mission }) {
  const t = useT()
  const { missions, player, places } = useHudStore()
  const at = m.location
  const place = at.type === 'place' ? places.find((p) => p.id === at.placeId) : undefined
  const route = at.type === 'geo' ? at : place?.location
  const stars = starsIfCompleted(m, missions, player)
  return (
    <section className="panel rounded-xl px-5 pt-[14px] pb-5" aria-labelledby="mission-title">
      <div className="flex items-center justify-between">
        <p className="text-[14px] font-medium uppercase">
          <span className="text-accent">{t.detail.eyebrow}</span>
          <span className="text-soft"> · </span>
          <span style={{ color: CATEGORIES[m.category].color }}>{t.categories[m.category]}</span>
        </p>
        <div className="-mr-2 flex">
          {route && (
            <a
              className="icon-btn"
              href={`https://www.google.com/maps/dir/?api=1&destination=${route.lat},${route.lng}`}
              target="_blank"
              rel="noreferrer"
              aria-label={t.detail.route}
              title={t.detail.route}
            >
              <Navigation size={15} />
            </a>
          )}
          <button type="button" className="icon-btn" aria-label={t.detail.edit} title={t.detail.edit} onClick={() => editMission(m)}>
            <Pencil size={15} />
          </button>
          <button type="button" className="icon-btn" aria-label={t.detail.remove} title={t.detail.remove} onClick={() => removeMission(m.id)}>
            <Trash2 size={15} />
          </button>
          <button type="button" className="icon-btn" aria-label={t.detail.close} title={t.detail.close} onClick={() => selectMission(null)}>
            <X size={17} />
          </button>
        </div>
      </div>
      <h2 id="mission-title" className="line-clamp-2 text-[22px] leading-tight font-semibold tracking-[-0.01em] break-words">
        {m.title}
      </h2>
      {place && (
        <button
          type="button"
          onClick={() => selectPlace(place.id)}
          className="mt-1 flex max-w-full items-center gap-1.5 text-[14px] underline-offset-4 hover:underline"
          style={{ color: PLACE_KINDS[place.kind].color }}
        >
          <PlaceIcon kind={place.kind} size={15} />
          <span className="truncate">{place.name}</span>
        </button>
      )}
      {m.notes && <p className="mt-1.5 max-h-24 overflow-y-auto leading-snug break-words whitespace-pre-line text-soft">{m.notes}</p>}
      <p className="mt-[11px] flex min-h-[39px] items-center gap-1.5 rounded-[7px] border border-line bg-inset px-3 text-[14px] text-soft">
        {t.detail.reward}
        <span className="font-semibold text-money">+{formatCash(m.rewardCash)}</span>
        {stars > 0 && (
          <span className="flex items-center gap-1 font-semibold text-alert">
            <span className="text-soft">·</span> -{stars}
            <Star size={14} fill="currentColor" strokeWidth={0} aria-label={t.status.wanted} />
          </span>
        )}
      </p>
      <button
        type="button"
        onClick={() => finishMission(m.id)}
        className="cta mt-4 h-[42px] w-full rounded-lg text-[15px] font-semibold uppercase"
      >
        {t.detail.complete}
      </button>
    </section>
  )
}
