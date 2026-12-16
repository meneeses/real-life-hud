import { Navigation, Pencil, Plus, Trash2, X } from 'lucide-react'
import { PLACE_KINDS } from '../../config/places'
import { useT } from '../../i18n/useT'
import { editPlace, newMissionAt } from '../../store/editor'
import { removePlace, selectPlace } from '../../store/game'
import { useHudStore } from '../../store/useHudStore'
import type { Place } from '../../types/hud'
import { isAt, openAt } from '../../utils/places'
import { MissionRow } from './MissionSidebar'

export function PlaceCard({ place }: { place: Place }) {
  const t = useT()
  const missions = useHudStore((s) => s.missions)
  const open = openAt(missions, place.id)
  const done = missions.filter(isAt(place.id)).length - open.length
  const { lng, lat } = place.location
  return (
    <section
      className="panel flex max-h-[min(460px,52dvh)] flex-col rounded-xl px-5 pt-[14px] pb-5"
      aria-labelledby="place-name"
    >
      <div className="flex items-center justify-between">
        <p
          className="text-[14px] font-medium uppercase"
          style={{ color: PLACE_KINDS[place.kind].color }}
        >
          {t.places.kinds[place.kind]}
        </p>
        <div className="-mr-2 flex">
          <a
            className="icon-btn"
            href={`https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`}
            target="_blank"
            rel="noreferrer"
            aria-label={t.detail.route}
            title={t.detail.route}
          >
            <Navigation size={15} />
          </a>
          <button type="button" className="icon-btn" aria-label={t.places.edit} title={t.places.edit} onClick={() => editPlace(place)}>
            <Pencil size={15} />
          </button>
          <button type="button" className="icon-btn" aria-label={t.places.remove} title={t.places.remove} onClick={() => removePlace(place.id)}>
            <Trash2 size={15} />
          </button>
          <button type="button" className="icon-btn" aria-label={t.places.close} title={t.places.close} onClick={() => selectPlace(null)}>
            <X size={17} />
          </button>
        </div>
      </div>
      <h2
        id="place-name"
        className="line-clamp-2 shrink-0 text-[22px] leading-tight font-semibold tracking-[-0.01em] break-words"
      >
        {place.name}
      </h2>
      <p className="mt-1 text-[13.5px] text-soft">{t.places.summary(open.length, done)}</p>
      {open.length > 0 && (
        <ul className="-mr-2 mt-3 flex min-h-0 flex-col gap-[6px] overflow-y-auto pr-2">
          {open.map((m) => (
            <li key={m.id}>
              <MissionRow mission={m} selected={false} showDay />
            </li>
          ))}
        </ul>
      )}
      <button
        type="button"
        onClick={() => newMissionAt(place)}
        className="cta mt-4 flex h-[42px] w-full shrink-0 items-center justify-center gap-2 rounded-lg text-[15px] font-semibold"
      >
        <Plus size={17} aria-hidden />
        {t.places.newMission}
      </button>
    </section>
  )
}
