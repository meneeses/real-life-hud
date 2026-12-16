import type { MapLibre } from './maplibre'
import type { CSSProperties } from 'react'
import { CategoryIcon } from '../CategoryIcon'
import { CATEGORIES } from '../../config/categories'
import { useT } from '../../i18n/useT'
import { selectMission } from '../../store/game'
import type { LngLat, Mission } from '../../types/hud'
import { MapMarker } from './MapMarker'

interface Props {
  map: MapLibre
  mission: Mission
  position: LngLat
  nearBase: boolean
  selected: boolean
  later: boolean
}

export function MissionMarker({ map, mission, position, nearBase, selected, later }: Props) {
  const t = useT()
  const { color } = CATEGORIES[mission.category]
  return (
    <MapMarker map={map} position={position} zIndex={selected ? 4 : later ? 1 : 3}>
      <button
        type="button"
        className="ring-icon blip"
        style={{ '--cat': color } as CSSProperties}
        aria-label={t.map.blip(mission.title)}
        aria-pressed={selected}
        data-later={later}
        data-near={nearBase}
        title={mission.title}
        onClick={(e) => {
          e.stopPropagation()
          selectMission(mission.id)
        }}
      >
        <CategoryIcon category={mission.category} size={24} />
      </button>
    </MapMarker>
  )
}
