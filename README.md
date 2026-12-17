# Real Life HUD

Your to-do list as an open-world game. Tasks are missions on a real, dark city map. Finishing them earns cash and XP. Missing a deadline puts wanted stars on you.

**[Play the demo](https://real-life-hud.vercel.app/?demo)** or [start your own](https://real-life-hud.vercel.app).

![The HUD in demo mode](docs/screenshots/demo.png)

| The whole globe | Mission passed | Classic 2004 skin | Phone |
|---|---|---|---|
| ![The globe with country names](docs/screenshots/globe.png) | ![Celebration overlay](docs/screenshots/passed.png) | ![Amber skin](docs/screenshots/classic.png) | ![Phone layout](docs/screenshots/phone.png) |

| A place and its missions | Missions by place |
|---|---|
| ![The gym selected on the map, with its missions listed](docs/screenshots/place.png) | ![Missions grouped under home and gym](docs/screenshots/missions.png) |

| Achievements | Stats |
|---|---|
| ![One achievement unlocked, two in progress](docs/screenshots/achievements.png) | ![On-time rate and missions by week](docs/screenshots/stats.png) |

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
- Write what you have to do and the AI suggests the missions and places. You confirm, edit or discard each one (needs sign-in)
- Optional Google sign-in that saves your progress and joins it across devices
- English and Portuguese, three skins, and sound effects synthesized in the browser
- Desktop, tablet and phone layouts, keyboard access and reduced motion
- Three achievements with progress, an unlock date, a toast and a sound
- Stats drawn from your mission history: on time and late by week, on-time rate, and missions by category

## Rules worth knowing

- **Deleting an overdue mission doesn't clear its star.** It stays as residual heat, which goes away after a full day with nothing overdue, or by finishing a mission that carries the −1 star bonus.
- **Clean record** takes three full days without a star, counted from your first mission. A deadline missed while the app was closed breaks the count at that deadline.
- **Speedrunner** takes three missions finished before noon on one day, in your local time. **City legend** takes $10,000 earned. Achievements are never taken back.
- **In the stats, each mission counts once.** A late mission belongs to the week of its deadline, even if you finished it later. A mission you reschedule is judged by its new deadline, and a deleted one leaves the numbers.
- **Deleting a place keeps its missions.** They stay on the map at the same spot.
- **The radar's bars:** green is your streak of days with a finished mission, out of seven. Blue is your shield, which drops with every star.

## How it's built

React 19, TypeScript, Vite, Tailwind CSS 4, MapLibre GL, Zustand and Motion, with Supabase for optional accounts.

- **Rules are pure functions.** [`wantedEngine.ts`](src/utils/wantedEngine.ts), [`achievements.ts`](src/utils/achievements.ts), [`stats.ts`](src/utils/stats.ts) and [`radarMath.ts`](src/utils/radarMath.ts) know nothing about React, so they are tested directly.
- **One clock.** Everything reads time from [`clock.ts`](src/utils/clock.ts), which is how the demo can skip ahead 30 minutes.
- **Markers can't drift.** MapLibre positions a wrapper element, and React renders the blip inside it through a portal. Styling never touches the wrapper ([`MapMarker.tsx`](src/components/map/MapMarker.tsx)).
- **Missions without an address never overlap.** Each takes a slot on a golden-angle spiral around the base ([`baseOrbit.ts`](src/utils/baseOrbit.ts)).
- **Local first.** Everything is written to the browser, then copied to the player's account by [`cloud.ts`](src/store/cloud.ts). The game works offline and without an account. Saved data carries a version, and [`useHudStore.ts`](src/store/useHudStore.ts) migrates older ones.
- **Devices merge instead of overwriting.** Each save has a revision. When two devices moved on separately, [`mergeSaves.ts`](src/utils/mergeSaves.ts) compares both with the last save they shared, so deletions hold and a mission finished twice pays once.
- **The AI only suggests.** A [Supabase function](supabase/functions/plan-missions/index.ts) keeps the key and the daily limits, [`plan.ts`](src/utils/plan.ts) checks every answer, and addresses come from a map search ([`geocode.ts`](src/utils/geocode.ts)), never from the model.
- **Voice works in any browser that records audio.** The browser's own speech recognition is blocked in Brave, so [`recorder.ts`](src/utils/recorder.ts) records up to a minute and [another function](supabase/functions/transcribe-voice/index.ts) turns it into text for the player to check.
- **The database enforces who sees what.** Row-level security limits every player to their own row ([migration](supabase/migrations)). The key in `.env` is public by design.

To use your own Supabase project, run the migrations, create a Google web client with your site's address, ending in `/`, as a redirect URI, add its ID to the Google provider in Supabase, and put your values in `.env.local`. With those values empty, the app builds without accounts.

For the AI, deploy the `plan-missions` and `transcribe-voice` functions with `verify_jwt` off, as in `supabase/config.toml`, and add a [Groq](https://console.groq.com/keys) key to the project's Edge Function secrets as `GROQ_API_KEY`. The daily limits are in the `ai_usage` and `voice_usage` migrations: 10 requests per player and 90 in total, and 20 recordings per player and 400 in total.

```bash
npm test          # rules
npm run test:e2e  # full flows, in your installed Chrome
npm run lint
npm run build
```

## Privacy

[Read the privacy policy](https://real-life-hud.vercel.app/privacy.html).

Without an account, missions, places and your base are saved only in your browser. If you sign in with Google, they are also stored in your account, along with your name, email and profile picture as provided by Google, so you can play on any device. Only you can read them through the app, and "Delete account" in the account menu erases them. If you use the AI, your text, your voice recordings and the names of your saved places go to Groq, and the addresses it looks up go to Photon. The map first opens on a city in your time zone, and your location is requested only if you click "Use my location". As with any online map, the tile server (OpenFreeMap) sees which area you are viewing.

## Credits

Map data © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, [OpenMapTiles](https://www.openmaptiles.org/) schema, tiles by [OpenFreeMap](https://openfreemap.org). Icons by [Lucide](https://lucide.dev).

A fan project inspired by open-world games. Not affiliated with or endorsed by Rockstar Games or Take-Two Interactive, and it uses none of their assets.
