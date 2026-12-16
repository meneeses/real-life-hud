import type { LngLat } from '../types/hud'

export const PHILADELPHIA: LngLat = { lng: -75.1652, lat: 39.9526 }

/** A city per time zone: a sensible first view without asking for anything. */
const ZONES: Record<string, [lng: number, lat: number]> = {
  'America/Sao_Paulo': [-46.6388, -23.5489],
  'America/Bahia': [-38.5016, -12.9718],
  'America/Fortaleza': [-38.5267, -3.7319],
  'America/Recife': [-34.8811, -8.0539],
  'America/Maceio': [-35.7353, -9.6658],
  'America/Belem': [-48.4902, -1.4558],
  'America/Manaus': [-60.0217, -3.119],
  'America/Cuiaba': [-56.0979, -15.6014],
  'America/Campo_Grande': [-54.6201, -20.4697],
  'America/Porto_Velho': [-63.9039, -8.7612],
  'America/Rio_Branco': [-67.8099, -9.9747],
  'America/Argentina/Buenos_Aires': [-58.3816, -34.6037],
  'America/Buenos_Aires': [-58.3816, -34.6037],
  'America/Santiago': [-70.6693, -33.4489],
  'America/Bogota': [-74.0721, 4.711],
  'America/Lima': [-77.0428, -12.0464],
  'America/Montevideo': [-56.1645, -34.9011],
  'America/Mexico_City': [-99.1332, 19.4326],
  'America/New_York': [-73.9857, 40.7484],
  'America/Toronto': [-79.3832, 43.6532],
  'America/Chicago': [-87.6298, 41.8781],
  'America/Denver': [-104.9903, 39.7392],
  'America/Phoenix': [-112.074, 33.4484],
  'America/Los_Angeles': [-118.2437, 34.0522],
  'America/Vancouver': [-123.1207, 49.2827],
  'Europe/Lisbon': [-9.1393, 38.7223],
  'Europe/Madrid': [-3.7038, 40.4168],
  'Europe/London': [-0.1276, 51.5072],
  'Europe/Dublin': [-6.2603, 53.3498],
  'Europe/Paris': [2.3522, 48.8566],
  'Europe/Brussels': [4.3517, 50.8503],
  'Europe/Amsterdam': [4.9041, 52.3676],
  'Europe/Berlin': [13.405, 52.52],
  'Europe/Zurich': [8.5417, 47.3769],
  'Europe/Rome': [12.4964, 41.9028],
  'Europe/Vienna': [16.3738, 48.2082],
  'Europe/Warsaw': [21.0122, 52.2297],
  'Europe/Stockholm': [18.0686, 59.3293],
  'Africa/Johannesburg': [28.0473, -26.2041],
  'Africa/Lagos': [3.3792, 6.5244],
  'Asia/Dubai': [55.2708, 25.2048],
  'Asia/Kolkata': [72.8777, 19.076],
  'Asia/Calcutta': [72.8777, 19.076],
  'Asia/Singapore': [103.8198, 1.3521],
  'Asia/Shanghai': [121.4737, 31.2304],
  'Asia/Seoul': [126.978, 37.5665],
  'Asia/Tokyo': [139.6917, 35.6895],
  'Australia/Sydney': [151.2093, -33.8688],
  'Australia/Melbourne': [144.9631, -37.8136],
}

export function cityFromTimeZone(
  zone = Intl.DateTimeFormat().resolvedOptions().timeZone,
): LngLat {
  const hit = ZONES[zone]
  return hit ? { lng: hit[0], lat: hit[1] } : PHILADELPHIA
}

export type LocateFailure = 'denied' | 'unavailable'

/** Asks the browser for the position. Call only from a user action. */
export function locate(
  geo: Geolocation | undefined = navigator.geolocation,
): Promise<LngLat | LocateFailure> {
  return new Promise((resolve) => {
    if (!geo) return resolve('unavailable')
    geo.getCurrentPosition(
      ({ coords }) => resolve({ lng: coords.longitude, lat: coords.latitude }),
      (error) => resolve(error.code === 1 ? 'denied' : 'unavailable'),
      { timeout: 10_000, maximumAge: 600_000 },
    )
  })
}
