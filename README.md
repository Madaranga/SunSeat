# SunSeat

**[Open SunSeat](https://sunseat-five.vercel.app/)** · [Live API documentation](https://sunseat-five.vercel.app/api/docs) · [Health check](https://sunseat-five.vercel.app/api/health)

Choose the side of a bus that is likely to spend less time in direct sun. Plan Sri Lankan journeys or search worldwide. Compare three departure times, inspect the sunlight along the route or enable live recommendations while moving.

![Desktop planner](docs/1366.png)

[Mobile view](docs/390.png) · [Live desktop result](docs/live-1366.png) · [Live mobile result](docs/live-390.png) · [Verification report](docs/verification.md) · [Architecture and mathematics](docs/design.md) · [OpenAPI](docs/openapi.json)

## Try it

Allow location access to fill **From** automatically, or type a starting point. The planner requests one fix and never saves GPS trips to history. Choose **To**. Type a prefix in either field to see up to five matches. Sri Lankan locations come first, with recent selections ahead of built-in cities. This browser remembers up to 30 selected named places even before submission, plus four recent named journeys. Clear history removes both lists. After three characters and a 450 ms pause, the API sends the typed prefix to [Photon](https://github.com/komoot/photon) with a fixed Sri Lanka bias for up to eight combined suggestions. No GPS position is sent to Photon. Select a match by tapping it or with the arrow keys and Enter. Explicit worldwide searches favour Sri Lanka without excluding other countries. For other places, type a name, press Enter or select the magnifier, then choose a result. Enter local time at the origin and select **Find my seat**. Facing forward, green is the recommended side and orange is the more exposed side. The summary sun marks the side with more total direct sunlight. Green seats may still get sun on individual stretches. Gray seats with no sun marker mean either side. Live travel shows the current relative solar angle.

Select a map section to inspect a representative sample. Compare one hour earlier or later, or request current cloud cover at the start. The forecast does not alter the recommendation. Live travel needs location permission and sufficient movement. Stop tracking or leave the section to end the watch. GPS can be unreliable indoors.

## Local installation

Use Python 3.14, Node 24 or 26 with npm, Git and an internet connection. These PowerShell commands start at the repository root.

```powershell
python -m venv backend/.venv
. ./backend/.venv/Scripts/Activate.ps1
python -m pip install -r backend/requirements.txt
Set-Location frontend
npm.cmd ci
npm.cmd run build
Set-Location ..
```

On Windows, double-click **Start SunSeat.cmd**. It opens the built app in your browser after startup. Leave the window open and use the URL printed there. It tries port 8020, then 18012, then an available loopback port. Add /api/docs to that address for Swagger. History belongs to each browser origin, so changing ports can show a separate history. For other systems activate the virtual environment, change into backend and run `python -m uvicorn local:site --port 8020`. Rebuild after frontend changes.

For hot frontend development run `python -m uvicorn app.main:app --port 8012` inside backend with the environment active. Run `npm run dev` inside frontend in a second terminal. Open http://localhost:5173. Vite forwards /api to Uvicorn. Standalone Swagger is at http://127.0.0.1:8012/docs.

## Configuration

No secrets are required for a local trial. Copy backend/.env.example to backend/.env for overrides and restart the API. Do not commit credentials.

| Variable | Purpose |
|---|---|
| ORS_API_KEY | Server-only OpenRouteService credential. When absent, use OSRM for light local trials. An ORS error is reported without sending coordinates to another provider. |
| OSRM_URL | OSRM base address, no trailing slash. Use a dedicated provider before scaling. |
| CORS_ORIGINS | Comma-separated exact frontend origins without spaces or trailing slashes |
| PHOTON_URL | Autocomplete server base URL. The public Photon demo is for limited usage. Configure dedicated hosting for larger volumes. |
| NOMINATIM_URL | Geocoding base address without a trailing slash |
| USER_AGENT | Unique app identification with operator contact for public requests |
| VITE_API_URL | Frontend build-time public backend origin with no trailing slash. Leave unset for local proxy or combined app. Never put secrets in Vite variables. |

## Architecture

The React and Vite client uses Tailwind, Lucide, Leaflet and React Leaflet. The FastAPI service validates Pydantic requests, uses HTTPX for providers, and combines Astral, tzfpy and zoneinfo for solar geometry. Uvicorn serves the API. No database is needed.

- frontend/src contains planner, place search, seat diagram, maps, live mode and HTTP functions.
- backend/app contains endpoints, validation, providers, timing, geometry and exposure modules.
- backend/tests and frontend/src/App.test.jsx cover the core contracts. frontend/smoke.mjs exercises the built UI.
- docs contains five Mermaid diagrams, calculation notes, screenshots and API schema.
- .github/workflows runs lint, tests and builds. The root vercel.json builds frontend/dist and sends /api requests to api/server.py.

## API

Coordinates use [longitude, latitude]. The standalone API exposes these paths. Prefix them with /api for the combined local site.

| Method and path | Request | Result |
|---|---|---|
| GET /health | None | Service status |
| GET /suggest | q, 3–120 characters | Sri Lanka first, then international matches |
| POST /ride | start and end coordinate arrays | Journey analysis using server UTC boarding time |
| GET /search | q, 2–120 characters | Place names and coordinates |
| POST /route | start, end | Points, step indices and durations in seconds, distance in meters |
| POST /analysis | Route plus departure and optional tolerance | Recommendation, percentages, scores, segments, departure and arrival |
| POST /compare | Same as analysis | Three summaries in time order |
| POST /solar | point, offset-aware at, optional bearing | Solar angles and classification |
| POST /live | previous, point, accuracy in meters, elapsed seconds | Current direction or movement warning |
| GET /weather | lat and lon | Current cloud_cover percentage |

Example analysis body for Swagger

```json
{"start":[79.8612,6.9271],"end":[80.6337,7.2906],"departure":"2026-12-17T08:00","tolerance":15}
```

Bad input returns 422, concurrent search may return 429, and upstream failures can return 502 or 503. The browser handles loading and retryable errors. High-detail journeys above 60,000 points or a week should be split.

## Method and limits

At each timed road interval, subtract the vehicle bearing from solar azimuth and normalize to 0–360°. Count night at elevation ≤ 0°. Treat directions within 15° of ahead or behind separately. The remaining first half-circle illuminates the right and the second illuminates the left. Divide accumulated seconds by total time. The side with fewer seconds wins. A separate projection score weights side seconds by angle and solar elevation. See the [full calculation](docs/design.md).

Road estimates can differ from bus routes, traffic and stops. Clouds, trees, structures, hills, tint and vehicle geometry affect actual light. **Shade is never guaranteed.** Cross-border zone boundaries and locations near the date line may need additional checks.

## Tests

With the virtual environment active, run `python -m pytest -q` from backend. From frontend run `npm run lint`, `npm test` and `npm run build`. For optional network checks install the test browser with `npx playwright install chromium --only-shell`, then run `node smoke.mjs` from frontend. This updates screenshots and calls real services. Use only for occasional manual verification. See [results](docs/verification.md).

## Vercel hosting

Deploy the repository root with the Vercel CLI using `vercel deploy --prod` in a Hobby workspace. Use the Other framework preset and the committed build settings. Leave VITE_API_URL unset. React calls the same origin under /api. The root requirements.txt pins runtime packages and .python-version selects Python 3.14. No separate backend host is required.

After publishing, check /api/health and /api/docs. To repeat the browser checks, set SUNSEAT_URL to the production HTTPS origin without a trailing slash, then run `node live.mjs` inside frontend with Playwright Chromium installed. This makes real routing requests and overwrites the live screenshots.

This is a low-volume personal project. Public OSRM availability and rate limits can affect journeys. Set ORS_API_KEY in Vercel for OpenRouteService. The Nominatim cache and throttle are per function instance. Configure a shared rate limiter or dedicated geocoder before expanding traffic. Follow the [Nominatim policy](https://operations.osmfoundation.org/policies/nominatim/) and [tile policy](https://operations.osmfoundation.org/policies/tiles/). Review provider terms and usage limits before increasing traffic.

Search terms and coordinates reach external providers as described under How it works. Live readings go to the API. The UI keeps four recent non-GPS journeys locally. Clear them on shared devices. Review host logs and retention before publishing.

## Future improvements

Add scheduled bus shapes and stop times, Sinhala and Tamil translations, shared provider caching, more accessible navigation of individual map sections and field validation on moving buses.

## License and credits

No redistribution license has been selected for the application. All rights reserved pending the owner's choice. Dependencies retain their own licenses. Maps and geocoding use [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). Routing uses [OpenRouteService](https://openrouteservice.org/) or [OSRM](https://project-osrm.org/). Weather is supplied by [Open-Meteo](https://open-meteo.com/).

## Live travel

Open **Live travel** and allow precise location while using the site. The GPS badge distinguishes a connected device, a weak or lost signal and blocked permission. Last updated shows the sampled GPS time in your device's local time. Solar azimuth runs clockwise from north and negative elevation means the sun is below the horizon. Stationary solar readings may be reused for up to 30 seconds.

**Start tracking** displays your current position and an accuracy circle. On supported phones **Enable compass** can show an approximate facing angle while stationary. Hold the phone flat. GPS course takes precedence. The compass does not set seat advice. A gold ray points toward the sun in daylight. The map stays north-up.

Tap **Get into a bus?**, pick a destination, then **Start bus trip**. SunSeat sends the boarding point and destination to the routing service through its API. It switches to a bus marker and shows the planned heading near boarding until GPS provides a course. **Follow me** tracks movement. **Full route** fits the journey. Tap the colored sections or drag the timeline to inspect sunlight direction and vehicle heading. The time slider leaves the live location unchanged.

Whole-trip advice is calculated once from boarding time. Current advice updates with movement and can differ. If GPS is lost, the marker disappears but the trip forecast remains. This is an estimated driving route without automatic rerouting or transit schedules. Use **Change destination** to recalculate from your current point or **End bus trip** to return to the regular map. Live destinations are not added to history.

For the browser integration test, build the frontend, set PYTHON to the backend virtual environment interpreter and run `node ride.mjs` inside frontend with Playwright Chromium installed. BROWSER_CHANNEL can select a locally installed chrome. The test uses simulated GPS, FastAPI TestClient and real provider requests. DAYLIGHT_CHECK=1 adds a Denver solar check during local daylight there.

The bus diagram faces forward. Current seat advice requires two usable positions at least four seconds apart, with displacement of at least 12 metres or twice the reported uncertainty, whichever is larger. Accuracy worse than 50 metres hides advice. A stationary estimate is based on small displacements and can be affected by GPS drift. Stop tracking or leave Live travel to end the watch.

[Stationary view](docs/stationary.png) · [Moving view](docs/moving.png). Both screenshots use emulated GPS with the deployed solar API. To repeat the check, set SUNSEAT_URL as described above and run `node travel.mjs` inside frontend.
