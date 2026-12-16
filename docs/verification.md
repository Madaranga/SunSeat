# Production verification

On December 16, 2026, Chromium opened [SunSeat](https://sunseat-five.vercel.app/) over public HTTPS without authentication. Both browser runs submitted December 17 at 08:00 Asia/Colombo through the deployed API and received HTTP 200. Both rendered the seat recommendation without horizontal overflow, opened a Leaflet sunlight popup and switched to dark mode.

| Browser | Journey | Recommendation |
|---|---|---|
| [1366 px desktop](live-1366.png) | Colombo to Kandy | Left |
| [390 px touch emulation](live-390.png) | Kandy to Colombo | Right |

The same-origin API health check and OpenAPI schema responded successfully. These live tests used OSRM. The local suite also includes a separate passing test for the Vercel ASGI mount.

# Verification on Windows

Python 3.14.6, Node 26.15.0 and Chromium headless shell. Local checks ran on December 16, 2026.

- 31 Pytest cases passed. One Starlette warning concerns future TestClient HTTPX compatibility.
- 4 Vitest cases passed. ESLint and the Vite production build passed.
- The Chromium smoke run loaded the built assets, forwarded requests to the real FastAPI TestClient, and reached OSRM. The planner fit 320, 390 and 1366 CSS pixels. The run submitted at 390 px, checked results width, opened map details, observed OSM tile loading, compared times, changed theme and exercised unavailable GPS. Remaining background tile downloads were canceled when leaving the map.
- A separate API run resolved London via Nominatim and returned current Colombo cloud cover via Open-Meteo.
- The combined local app served HTML, health, Swagger and OpenAPI through TestClient. Windows sandbox loopback timed out across processes. The desktop launcher outside the sandbox remains unverified.

## Real road requests

OSRM driving geometry for December 17, 2026 at 08:00 Asia/Colombo. All five API calls returned HTTP 200. These are observed outputs, not fixtures or guaranteed future predictions.

| Start | End | km | Recommended side |
|---|---|---:|---|
| Colombo | Kandy | 114.4 | Left |
| Kandy | Colombo | 113.2 | Right |
| Colombo | Galle | 118.2 | Right |
| Galle | Colombo | 124.1 | Left |
| Colombo | Jaffna | 396.6 | Left |

## Limits of verification

Automated morning, noon, evening and night cases use labeled synthetic geometry. ORS response parsing used a fixture. GPS denial and motion tests used simulated inputs. No outdoor ride, physical handset or live ORS credential was tested. The browser adapter uses the reserved sunseat.test origin. It cannot validate public DNS, TLS, CORS or deployment connectivity.

## Live travel update

A 390 px touch-enabled Chromium run used emulated geolocation with the public Vercel API. The stationary state showed solar metrics with no travel bearing. During the daytime test, northbound travel gave a 0° bearing and a left seat suggestion. Reversing to 180° switched the suggestion to the right. Reducing accuracy to 100 m removed the suggestion. Stopping returned the GPS status to Off. These are controlled inputs, not a field test. Depending on the current sun position, another run may recommend either side.
