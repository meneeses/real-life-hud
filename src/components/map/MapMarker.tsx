import { Marker, type MapLibre } from './maplibre'
import { useEffect, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import type { LngLat } from '../../types/hud'

interface Props {
  map: MapLibre
  position: LngLat
  zIndex?: number
  children: ReactNode
}

/**
 * Anchors React content to a coordinate. MapLibre owns the wrapper element (its class and
 * transform position the marker), so all styling goes on the children, never on the wrapper.
 */
export function MapMarker({ map, position: { lng, lat }, zIndex = 1, children }: Props) {
  const [marker] = useState(
    () => new Marker({ element: document.createElement('div'), anchor: 'center' }),
  )

  useEffect(() => {
    marker.setLngLat([lng, lat]).addTo(map)
  }, [marker, map, lng, lat])

  useEffect(() => {
    marker.getElement().style.zIndex = String(zIndex)
  }, [marker, zIndex])

  useEffect(() => () => void marker.remove(), [marker])

  return createPortal(children, marker.getElement())
}
