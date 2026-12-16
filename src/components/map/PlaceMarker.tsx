import type { CSSProperties } from 'react'
import { PLACE_KINDS } from '../../config/places'
import { useT } from '../../i18n/useT'
import { selectPlace } from '../../store/game'
import type { Mission, Place } from '../../types/hud'
import { PlaceIcon } from '../PlaceIcon'
import { MapMarker } from './MapMarker'
import type { MapLibre } from './maplibre'

interface Props {
  map: MapLibre
  place: Place
  missions: Mission[]
  nearBase: boolean
  selected: boolean
}

/** Square where missions are round: a place holds missions, it isn't one. */
export function PlaceMarker({ map, place, missions, nearBase, selected }: Props) {
  const t = useT()
  const late = missions.some((m) => m.status === 'overdue')
  return (
    <MapMarker map={map} position={place.location} zIndex={selected ? 4 : 3}>
      <button
        type="button"
        className="ring-icon blip place-blip"
        style={{ '--cat': PLACE_KINDS[place.kind].color } as CSSProperties}
        aria-label={t.places.marker(place.name, missions.length)}
        aria-pressed={selected}
        data-near={nearBase}
        onClick={(e) => {
          e.stopPropagation()
          selectPlace(place.id)
        }}
      >
        <PlaceIcon kind={place.kind} size={24} />
        {missions.length > 0 && (
          <span className="place-count" data-late={late}>
            {missions.length}
          </span>
        )}
        <span className="place-name">{place.name}</span>
      </button>
    </MapMarker>
  )
}
