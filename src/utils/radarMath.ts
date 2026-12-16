import type { LngLat } from '../types/hud'

const TILE = 512
const rad = (deg: number) => (deg * Math.PI) / 180

function toWorld({ lng, lat }: LngLat, zoom: number) {
  const size = TILE * 2 ** zoom
  const s = Math.sin(rad(lat))
  return {
    x: ((lng + 180) / 360) * size,
    y: (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * size,
  }
}

function fromWorld(x: number, y: number, zoom: number): LngLat {
  const size = TILE * 2 ** zoom
  const n = Math.PI * (1 - (2 * y) / size)
  return { lng: (x / size) * 360 - 180, lat: (Math.atan(Math.sinh(n)) * 180) / Math.PI }
}

function rotate(x: number, y: number, deg: number) {
  const c = Math.cos(rad(deg))
  const s = Math.sin(rad(deg))
  return { x: x * c - y * s, y: x * s + y * c }
}

/** Screen-pixel offset from `center` to `point` on a Web Mercator map. */
export function pixelOffset(center: LngLat, point: LngLat, zoom: number, bearing: number) {
  const a = toWorld(center, zoom)
  const b = toWorld(point, zoom)
  return rotate(b.x - a.x, b.y - a.y, -bearing)
}

/** Inverse of `pixelOffset`. */
export function offsetByPixels(
  center: LngLat,
  dx: number,
  dy: number,
  zoom: number,
  bearing: number,
): LngLat {
  const a = toWorld(center, zoom)
  const d = rotate(dx, dy, bearing)
  return fromWorld(a.x + d.x, a.y + d.y, zoom)
}

/** Places a point on the radar; anything outside sticks to the border along its true direction. */
export function clampToRadar(
  offset: { x: number; y: number },
  width: number,
  height: number,
  inset = 0,
) {
  const hw = width / 2 - inset
  const hh = height / 2 - inset
  const overflow = Math.max(Math.abs(offset.x) / hw, Math.abs(offset.y) / hh)
  const clamped = overflow > 1
  const k = clamped ? 1 / overflow : 1
  return { x: width / 2 + offset.x * k, y: height / 2 + offset.y * k, clamped }
}
