import { Globe, LocateFixed, MapPinPlus, Minus, Plus } from 'lucide-react'
import { useT } from '../../i18n/useT'
import { startNewPlace } from '../../store/editor'

interface Props {
  far: boolean
  onGlobe: () => void
  onZoomIn: () => void
  onZoomOut: () => void
}

export function MapControls({ far, onGlobe, onZoomIn, onZoomOut }: Props) {
  const t = useT()
  const label = far ? t.map.backToBase : t.map.globe
  const Icon = far ? LocateFixed : Globe
  return (
    <div className="glass absolute top-[122px] left-3 z-10 flex flex-col rounded-lg p-1 lg:top-auto lg:bottom-7 lg:left-[294px]">
      <button type="button" className="icon-btn" aria-label={label} title={label} onClick={onGlobe}>
        <Icon size={18} />
      </button>
      <button type="button" className="icon-btn" aria-label={t.places.add} title={t.places.add} onClick={startNewPlace}>
        <MapPinPlus size={18} />
      </button>
      {/* Phones pinch instead. */}
      <button type="button" className="icon-btn max-lg:hidden" aria-label={t.map.zoomIn} title={t.map.zoomIn} onClick={onZoomIn}>
        <Plus size={18} />
      </button>
      <button type="button" className="icon-btn max-lg:hidden" aria-label={t.map.zoomOut} title={t.map.zoomOut} onClick={onZoomOut}>
        <Minus size={18} />
      </button>
    </div>
  )
}
