# SunSeat

Choose the side of a bus that is likely to spend less time in direct sun. Plan Sri Lankan journeys or search worldwide. Compare three departure times, inspect the sunlight along the route or enable live recommendations while moving.

![Desktop planner](docs/1366.png)

[Mobile view](docs/390.png) · [Analysis screenshot](docs/result.png) · [Verification report](docs/verification.md) · [Architecture and mathematics](docs/design.md) · [OpenAPI](docs/openapi.json)

## Try it

Choose **From** and **To**, or use the location button. Suggestions come from common Sri Lankan cities and recent named journeys. For other places, type a name, press Enter or select the magnifier, then choose a result. Enter local time at the origin and select **Find my seat**. Facing forward, green is the recommended side and orange is the more exposed side. The sun icon shows the first segment only. Gray seats mean either side.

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

On Windows, open **Start SunSeat.cmd** and visit http://127.0.0.1:8020 with Swagger at http://127.0.0.1:8020/api/docs. For other systems activate the virtual environment, change into backend and run `python -m uvicorn local:site --port 8020`. Rebuild after frontend changes.

For hot frontend development run `python -m uvicorn app.main:app --port 8012` inside backend with the environment active. Run `npm run dev` inside frontend in a second terminal. Open http://localhost:5173. Vite forwards /api to Uvicorn. Standalone Swagger is at http://127.0.0.1:8012/docs.

## Configuration

No secrets are required for a local trial. Copy backend/.env.example to backend/.env for overrides and restart the API. Do not commit credentials.

| Variable | Purpose |
|---|---|
| ORS_API_KEY | Server-only OpenRouteService credential. When absent, use OSRM for light local trials. An ORS error is reported without sending coordinates to another provider. |
| OSRM_URL | OSRM base address, no trailing slash. Use a dedicated provider before scaling. |
| CORS_ORIGINS | Comma-separated exact frontend origins without spaces or trailing slashes |
| NOMINATIM_URL | Geocoding base address without a trailing slash |
| USER_AGENT | Unique app identification with operator contact for public requests |
| VITE_API_URL | Frontend build-time public backend origin with no trailing slash. Leave unset for local proxy or combined app. Never put secrets in Vite variables. |

## Architecture

The React and Vite client uses Tailwind, Lucide, Leaflet and React Leaflet. The FastAPI service validates Pydantic requests, uses HTTPX for providers, and combines Astral, tzfpy and zoneinfo for solar geometry. Uvicorn serves the API. No database is needed.

- frontend/src contains planner, place search, seat diagram, maps, live mode and HTTP functions.
- backend/app contains endpoints, validation, providers, timing, geometry and exposure modules.
- backend/tests and frontend/src/App.test.jsx cover the core contracts. frontend/smoke.mjs exercises the built UI.
- docs contains five Mermaid diagrams, calculation notes, screenshots and API schema.
- .github/workflows runs lint, tests and builds. render.yaml and frontend/vercel.json describe hosting.

## API

Coordinates use [longitude, latitude]. The standalone API exposes these paths. Prefix them with /api for the combined local site.

| Method and path | Request | Result |
|---|---|---|
| GET /health | None | Service status |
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

## Hosting checklist

1. Push the main branch to an empty SunSeat GitHub repository. Review Actions results before releasing.
2. In Render import render.yaml as a Blueprint. Keep the free web service plan. Set ORS_API_KEY, USER_AGENT and CORS_ORIGINS. Verify /health and /docs at the generated backend origin.
3. Import frontend as the Vercel project root. Set VITE_API_URL to that HTTPS backend origin and deploy. Update Render CORS_ORIGINS to the exact Vercel origin, restart and retest.
4. Verify browser search, Colombo–Kandy, night, map, comparison and GPS on desktop and mobile over HTTPS. Record a public URL only after validation. No public deployment has been verified.

Before public traffic, configure abuse protection and provider quotas. Use one API process for the in-memory Nominatim cache and rate limit. Switch to a shared limiter or dedicated geocoder for multiple workers. Follow the [Nominatim policy](https://operations.osmfoundation.org/policies/nominatim/) and [tile policy](https://operations.osmfoundation.org/policies/tiles/). Review provider terms and usage limits before increasing traffic.

Search terms and coordinates reach external providers as described under How it works. Live readings go to the API. The UI keeps four recent non-GPS journeys locally. Clear them on shared devices. Review host logs and retention before publishing.

## Future improvements

Add scheduled bus shapes and stop times, Sinhala and Tamil translations, shared provider caching, more accessible navigation of individual map sections and field validation on moving buses.

## License and credits

No redistribution license has been selected for the application. All rights reserved pending the owner's choice. Dependencies retain their own licenses. Maps and geocoding use [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). Routing uses [OpenRouteService](https://openrouteservice.org/) or [OSRM](https://project-osrm.org/). Weather is supplied by [Open-Meteo](https://open-meteo.com/).
