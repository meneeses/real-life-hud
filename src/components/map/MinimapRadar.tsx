import { MapLibre } from './maplibre'
import { useEffect, useRef } from 'react'
import { CATEGORIES } from '../../config/categories'
import { buildMapStyle, mapBearing, MINIMAP_ZOOM } from '../../config/mapStyle'
import { THEMES } from '../../config/themes'
import { useT } from '../../i18n/useT'
import { useHudStore } from '../../store/useHudStore'
import { useSettings } from '../../store/useSettings'
import { useUiStore } from '../../store/useUiStore'
import { missionPosition } from '../../utils/baseOrbit'
import { endOfDay, useNow } from '../../utils/clock'
import { clampToRadar, pixelOffset } from '../../utils/radarMath'
import { dayStreak, MAX_STARS, wantedStars } from '../../utils/wantedEngine'
import { PlayerArrow } from './PlayerArrow'

const W = 236
const H = 142

export default function MinimapRadar() {
  const t = useT()
  const container = useRef<HTMLDivElement>(null)
  const map = useRef<MapLibre>(null)
  const { missions, player, places } = useHudStore()
  const theme = useSettings((s) => s.theme)
  const hidden = useUiStore((s) => s.hudHidden)
  const selectedId = useUiStore((s) => s.selectedId)
  const bearing = mapBearing(useUiStore((s) => s.demo))
  const time = useNow(30_000)
  const { base } = player

  useEffect(() => {
    try {
      map.current = new MapLibre({
        container: container.current!,
        style: buildMapStyle(THEMES[useSettings.getState().theme].map),
        center: useHudStore.getState().player.base,
        zoom: MINIMAP_ZOOM,
        interactive: false,
        attributionControl: false,
      })
      map.current.on('error', () => {}) // The main map reports failures.
    } catch {
      return
    }
    return () => {
      map.current?.remove()
      map.current = null
    }
  }, [])

  useEffect(() => void map.current?.jumpTo({ center: base, bearing }), [base, bearing])
  const styledTheme = useRef(theme)
  useEffect(() => {
    if (styledTheme.current === theme) return
    styledTheme.current = theme
    map.current?.setStyle(buildMapStyle(THEMES[theme].map))
  }, [theme])

  const streak = Math.min(7, dayStreak(missions, time))
  const shield = 1 - wantedStars(missions, player.residualHeat) / MAX_STARS
  const shieldPct = Math.round(shield * 100)
  const open = missions.filter(
    (m) => m.status !== 'completed' && (Date.parse(m.dueAt) <= endOfDay(time) || m.id === selectedId),
  )

  return (
    <section className="glass rounded-xl p-2" aria-label={t.minimap.label}>
      <div className="relative" style={{ width: W, height: H }}>
        <div className="map-fallback absolute inset-0 overflow-hidden rounded-md">
          <div ref={container} inert style={{ position: 'absolute', inset: 0, filter: 'brightness(1.5)' }} />
        </div>
        <PlayerArrow
          size={25}
          className="absolute top-1/2 left-1/2 -translate-1/2 text-white drop-shadow-[0_2px_3px_#000]"
        />
        <svg width={W} height={H} className="absolute inset-0 overflow-visible" aria-hidden>
          {open.map((m) => {
            const p = clampToRadar(
              pixelOffset(base, missionPosition(m, base, places), MINIMAP_ZOOM, bearing),
              W,
              H,
            )
            const { color } = CATEGORIES[m.category]
            return (
              <circle
                key={m.id}
                cx={p.x}
                cy={p.y}
                r={5.5}
                fill={color}
                stroke="#0c0e12"
                strokeWidth={1.5}
                style={{ filter: `drop-shadow(0 0 4px ${color})` }}
                data-clamped={p.clamped}
              />
            )
          })}
        </svg>
        <button
          type="button"
          onClick={() => useUiStore.getState().set({ hudHidden: !hidden, view: 'map' })}
          aria-pressed={hidden}
          aria-keyshortcuts="M"
          className="absolute right-1.5 bottom-1.5 flex items-center gap-2 rounded-md border border-line bg-solid/95 px-2 py-1 text-[13px] text-soft hover:text-ink"
        >
          <kbd className="grid size-[17px] place-items-center rounded-[4px] border border-soft/80 font-sans text-[10px] font-bold text-ink">
            M
          </kbd>
          {hidden ? t.minimap.restore : t.minimap.expand}
        </button>
      </div>
      <div className="mt-[7px] flex gap-1">
        <Bar color="var(--money)" value={streak / 7} label={t.minimap.streak(streak)} />
        <Bar color="#3593f5" value={shield} label={t.minimap.shield(shieldPct)} />
      </div>
    </section>
  )
}

function Bar({ color, value, label }: { color: string; value: number; label: string }) {
  return (
    <div
      role="img"
      aria-label={label}
      title={label}
      className="h-[7px] flex-1 overflow-hidden rounded-[3px]"
      style={{ background: `color-mix(in srgb, ${color} 24%, #11141a)` }}
    >
      <div
        className="h-full rounded-[3px] transition-[width] duration-700"
        style={{ width: `${value * 100}%`, background: color }}
      />
    </div>
  )
}
