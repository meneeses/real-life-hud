# Real Life HUD

Your to-do list as an open-world game. Tasks are missions on a real, dark city map. Finishing them earns cash and XP. Missing a deadline puts wanted stars on you.

![The HUD in demo mode](docs/screenshots/demo.png)

| The whole globe | Mission passed | Classic 2004 skin | Phone |
|---|---|---|---|
| ![The globe with country names](docs/screenshots/globe.png) | ![Celebration overlay](docs/screenshots/passed.png) | ![Amber skin](docs/screenshots/classic.png) | ![Phone layout](docs/screenshots/phone.png) |

## Try it

```bash
npm install
npm run dev
```

Open `http://localhost:5173/?demo` for a full day of sample missions. The demo has its own clock and data, so it never touches missions you created.

| Shortcut | Action |
|---|---|
| `M` | Hide or show the panels |
| `Shift + D` | Enter or leave the demo |
| Right-click the map | New mission at that point |
| Globe button | Fly out to the whole planet, and back to your base |
| Pin button | Add a place |
| `Esc` | Close the card, the overlay or map picking |

## What it does

- Create, edit, finish and delete missions, at a point on the map or "at my base"
- Save places such as home, work or the gym. Click one to see everything you have to do there
- See missions grouped by place, category or deadline
- Wanted stars that follow the clock: each overdue mission adds one, up to five
- Radar with blips pinned to its edge, pointing the true way to far missions
- The same map from street level to a globe, with countries, cities and neighborhoods named in your language
- English and Portuguese, three skins, and sound effects synthesized in the browser
- Desktop, tablet and phone layouts, keyboard access and reduced motion

Achievements and stats are previews for now.

## Rules worth knowing

- **Deleting an overdue mission doesn't clear its star.** It stays as residual heat, which goes away after a full day with nothing overdue, or by finishing a mission that carries the −1 star bonus.
- **The radar's bars:** green is your streak of days with a finished mission, out of seven. Blue is your shield, which drops with every star.

## How it's built

React 19, TypeScript, Vite, Tailwind CSS 4, MapLibre GL, Zustand and Motion. There is no backend.

- **Rules are pure functions.** [`wantedEngine.ts`](src/utils/wantedEngine.ts) and [`radarMath.ts`](src/utils/radarMath.ts) know nothing about React, so they are tested directly.
- **One clock.** Everything reads time from [`clock.ts`](src/utils/clock.ts), which is how the demo can skip ahead 30 minutes.
- **Markers can't drift.** MapLibre positions a wrapper element, and React renders the blip inside it through a portal. Styling never touches the wrapper ([`MapMarker.tsx`](src/components/map/MapMarker.tsx)).
- **Missions without an address never overlap.** Each takes a slot on a golden-angle spiral around the base ([`baseOrbit.ts`](src/utils/baseOrbit.ts)).
- **Storage is one file.** [`storage.ts`](src/store/storage.ts) wraps `localStorage` and can be swapped for a cloud backend.

```bash
npm test          # rules
npm run test:e2e  # full flows, in your installed Chrome
npm run lint
npm run build
```

## Privacy

Missions and your base are saved only in your browser. The map first opens on a city in your time zone, and your location is requested only if you click "Use my location". As with any online map, the tile server (OpenFreeMap) sees which area you are viewing.

## Credits

Map data © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, [OpenMapTiles](https://www.openmaptiles.org/) schema, tiles by [OpenFreeMap](https://openfreemap.org). Icons by [Lucide](https://lucide.dev).

A fan project inspired by open-world games. Not affiliated with or endorsed by Rockstar Games or Take-Two Interactive, and it uses none of their assets.
