import 'maplibre-gl/dist/maplibre-gl.css'
import { setWorkerUrl } from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'

// MapLibre guesses the worker's URL from its own, which breaks once it is bundled.
setWorkerUrl(workerUrl)

export { Map as MapLibre, Marker } from 'maplibre-gl'
