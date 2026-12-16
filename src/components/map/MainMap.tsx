import { MapLibre } from './maplibre'
import { useEffect, useRef, useState } from 'react'
import { DEMO_BASE_OFFSET } from '../../config/demoData'
import { buildMapStyle, FAR_ZOOM, globeZoom, MAP_ZOOM, mapBearing } from '../../config/mapStyle'
import { THEMES } from '../../config/themes'
import { useT } from '../../i18n/useT'
import { setBase } from '../../store/game'
import { openEditor } from '../../store/editor'
import { useHudStore } from '../../store/useHudStore'
import { useSettings } from '../../store/useSettings'
import { useUiStore } from '../../store/useUiStore'
import type { Lang, LngLat, ThemeId } from '../../types/hud'
import { missionPosition } from '../../utils/baseOrbit'
import { endOfDay, useNow } from '../../utils/clock'
import { openAt } from '../../utils/places'
import { MapMarker } from './MapMarker'
import { MapControls } from './MapControls'
import { MissionMarker } from './MissionMarker'
import { PlaceMarker } from './PlaceMarker'
import { PlayerArrow } from './PlayerArrow'

const isDesktop = () => window.matchMedia('(min-width: 1024px)').matches
/** Close enough to the base to pile up on it when seen from far away. */
const isNear = (a: LngLat, b: LngLat) => Math.abs(a.lng - b.lng) < 0.5 && Math.abs(a.lat - b.lat) < 0.5
const styleFor = (theme: ThemeId, lang: Lang) => buildMapStyle(THEMES[theme].map, lang)
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

function showBase(map: MapLibre, duration: number) {
  const { demo } = useUiStore.getState()
  map.flyTo({
    center: useHudStore.getState().player.base,
    zoom: MAP_ZOOM,
    bearing: mapBearing(demo),
    offset: demo && isDesktop() ? DEMO_BASE_OFFSET : [0, 0],
    duration: reducedMotion() ? 0 : duration,
  })
}

function showGlobe(map: MapLibre) {
  const { clientWidth, clientHeight } = map.getContainer()
  map.flyTo({
    center: [useHudStore.getState().player.base.lng, 12],
    zoom: globeZoom(clientWidth, clientHeight),
    bearing: 0,
    duration: reducedMotion() ? 0 : 2200,
  })
}

function handlePick({ lng, lat }: LngLat) {
  const { picking, editor, placeEditor, set } = useUiStore.getState()
  if (picking === 'base') {
    set({ picking: null })
    setBase({ lng, lat }, 'manual')
  } else if (picking === 'place' && placeEditor) {
    set({
      picking: null,
      placeEditor: { ...placeEditor, draft: { ...placeEditor.draft, location: { lng, lat } } },
    })
  } else if (picking === 'mission' && editor) {
    set({
      picking: null,
      editor: { ...editor, draft: { ...editor.draft, location: { type: 'geo', lng, lat } } },
    })
  }
}

export default function MainMap() {
  const t = useT()
  const container = useRef<HTMLDivElement>(null)
  const [map, setMap] = useState<MapLibre | null>(null)
  const [failed, setFailed] = useState(false)
  const [ready, setReady] = useState(false)
  const far = useUiStore((s) => s.farView)

  const missions = useHudStore((s) => s.missions)
  const places = useHudStore((s) => s.places)
  const base = useHudStore((s) => s.player.base)
  const theme = useSettings((s) => s.theme)
  const lang = useSettings((s) => s.lang)
  const selectedId = useUiStore((s) => s.selectedId)
  const selectedPlaceId = useUiStore((s) => s.selectedPlaceId)
  const focusNonce = useUiStore((s) => s.focusNonce)
  const picking = useUiStore((s) => s.picking)
  const demo = useUiStore((s) => s.demo)
  const onMap = useUiStore((s) => s.view === 'map')
  const pin = useUiStore((s) => {
    if (s.picking === 'place') return s.placeEditor?.draft.location
    const at = s.editor?.draft.location
    return s.picking === 'mission' && at?.type === 'geo' ? at : undefined
  })
  const today = endOfDay(useNow(30_000))

  useEffect(() => {
    let instance: MapLibre
    let loaded = false
    const { theme, lang } = useSettings.getState()
    try {
      instance = new MapLibre({
        container: container.current!,
        style: styleFor(theme, lang),
        center: useHudStore.getState().player.base,
        zoom: MAP_ZOOM,
        minZoom: 0.5,
        maxZoom: 18,
        attributionControl: false,
        dragRotate: false,
        pitchWithRotate: false,
      })
    } catch {
      queueMicrotask(() => setFailed(true)) // No WebGL
      return
    }
    instance.touchZoomRotate.disableRotation()
    instance.keyboard.disableRotation()
    // `load` and `idle` also fire when every request failed; a tile proves the map works.
    instance.on('sourcedata', (e) => {
      if (loaded || !e.tile) return
      loaded = true
      setFailed(false)
      setReady(true)
    })
    instance.on('error', () => {
      if (!loaded) setFailed(true)
    })
    instance.on('zoom', () => {
      const farView = instance.getZoom() < FAR_ZOOM
      if (farView !== useUiStore.getState().farView) useUiStore.getState().set({ farView })
    })
    // The demo's tilted framing suits a city; a tilted planet just looks wrong.
    instance.on('zoomend', () => {
      const bearing = instance.getZoom() < FAR_ZOOM ? 0 : mapBearing(useUiStore.getState().demo)
      if (Math.abs(instance.getBearing() - bearing) > 0.5) instance.easeTo({ bearing, duration: 400 })
    })
    instance.on('click', (e) => handlePick(e.lngLat))
    instance.on('contextmenu', ({ lngLat: { lng, lat } }) => {
      if (useUiStore.getState().picking) handlePick({ lng, lat })
      else openEditor({ type: 'geo', lng, lat })
    })
    // oxlint-disable-next-line react/set-state-in-effect -- the map can only exist after mount
    setMap(instance)
    return () => {
      instance.remove()
      useUiStore.getState().set({ farView: false })
    }
  }, [])

  useEffect(() => map?.getCanvas().setAttribute('aria-label', t.map.label), [map, t])

  const styled = useRef(theme + lang)
  useEffect(() => {
    if (!map || styled.current === theme + lang) return
    styled.current = theme + lang
    map.setStyle(styleFor(theme, lang))
  }, [map, theme, lang])

  // The base moved (first location, manual pick, demo): bring it into view.
  useEffect(() => {
    if (map) showBase(map, 0)
  }, [map, base, demo])

  useEffect(() => {
    if (!map || focusNonce === 0) return
    const { missions, player, places } = useHudStore.getState()
    const { selectedId, selectedPlaceId } = useUiStore.getState()
    const mission = missions.find((m) => m.id === selectedId)
    const center = mission
      ? missionPosition(mission, player.base, places)
      : places.find((p) => p.id === selectedPlaceId)?.location
    if (!center) return
    map.flyTo({
      center,
      zoom: Math.max(map.getZoom(), MAP_ZOOM),
      offset: isDesktop() ? [0, 0] : [0, -map.getContainer().clientHeight * 0.14],
      duration: reducedMotion() ? 0 : 1100,
      essential: true,
    })
  }, [map, focusNonce])

  return (
    <div className="absolute inset-0">
      <div
        ref={container}
        className="main-map map-fallback"
        style={{ position: 'absolute', inset: 0 }}
        data-picking={picking !== null}
        data-ready={ready}
        data-far={far}
      />
      <div className="vignette absolute inset-0" />
      {map && (
        <>
          <MapMarker map={map} position={base} zIndex={2}>
            <div className="player-dot" role="img" aria-label={t.map.player} title={t.map.player}>
              <PlayerArrow size={20} className="rotate-45" />
            </div>
          </MapMarker>
          {missions
            .filter((m) => m.status !== 'completed' && m.location.type !== 'place')
            .map((m) => (
              <MissionMarker
                key={m.id}
                map={map}
                mission={m}
                position={missionPosition(m, base, places)}
                nearBase={isNear(missionPosition(m, base, places), base)}
                selected={m.id === selectedId}
                later={Date.parse(m.dueAt) > today}
              />
            ))}
          {places.map((place) => {
            const open = openAt(missions, place.id)
            return (
              <PlaceMarker
                key={place.id}
                map={map}
                place={place}
                missions={open}
                nearBase={isNear(place.location, base)}
                selected={place.id === selectedPlaceId || open.some((m) => m.id === selectedId)}
              />
            )
          })}
          {pin && (
            <MapMarker map={map} position={pin} zIndex={5}>
              <div className="pointer-events-none size-5 rounded-full border-[3px] border-white bg-accent" />
            </MapMarker>
          )}
        </>
      )}
      {map && onMap && (
        <MapControls
          far={far}
          onGlobe={() => (far ? showBase(map, 2200) : showGlobe(map))}
          onZoomIn={() => map.zoomIn()}
          onZoomOut={() => map.zoomOut()}
        />
      )}
      {failed && (
        <div
          role="alert"
          className="glass absolute top-1/2 left-1/2 z-10 w-72 -translate-1/2 rounded-xl p-4 text-center leading-relaxed"
        >
          {t.map.failed}
          <button
            type="button"
            className="mt-2 block w-full font-semibold text-accent underline underline-offset-4"
            onClick={() => location.reload()}
          >
            {t.map.retry}
          </button>
        </div>
      )}
    </div>
  )
}
