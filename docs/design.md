# How SunSeat works

## Architecture
```mermaid
flowchart LR
  GPS[Browser GPS] --> UI[React planner]
  UI --> Map[React Leaflet]
  Map --> OSM[OpenStreetMap tiles]
  UI --> API[FastAPI]
  API --> Geo[Nominatim]
  API --> Road[OpenRouteService or OSRM]
  API --> Weather[Open-Meteo]
  API --> Engine[Astral and tzfpy]
```

## Passenger workflow
```mermaid
flowchart TD
  Home --> Planner --> Places --> LocalDeparture --> Analyze
  Analyze --> Seat --> Map
  Analyze --> Compare --> Seat
  Home --> Live --> Permission
  Permission -->|allowed| Motion --> LiveSeat
  Permission -->|denied| Planner
  LiveSeat --> Motion
  LiveSeat --> Stop
```

## Prediction
```mermaid
flowchart TD
  Road --> Edges --> Bearing --> Midpoint --> Solar
  Solar --> Horizon{Above horizon?}
  Horizon -->|no| Night
  Horizon -->|yes| Relative --> Direction
  Night --> Seconds
  Direction --> Seconds
  Seconds -->|more edges| Bearing
  Seconds -->|complete| CompareSides --> Recommendation
```

Coordinates are longitude and latitude in degrees. For latitudes φ₁ and φ₂ and change in longitude Δλ in radians, the initial heading is atan2(sin Δλ cos φ₂, cos φ₁ sin φ₂ − sin φ₁ cos φ₂ cos Δλ), converted to degrees clockwise from north and normalized to [0,360).

OSRM supplies per-edge seconds. ORS supplies maneuver durations, distributed by haversine distance over each maneuver's edges. Duplicate positions and zero-duration edges contribute no motion. Long edges are split into intervals no longer than 120 seconds. Astral evaluates geometric elevation and azimuth at each interval midpoint using UTC elapsed time.

Relative angle = (solar azimuth − heading + 360) mod 360. Elevation ≤ 0 takes precedence and gives night. Within tolerance of 0° or 180° use front or rear respectively. Otherwise the first half-circle is right and the second is left. Tolerance defaults to 15° and accepts 0–45°. Each second belongs to exactly one bucket.

Each bucket's percent is 100 × bucket seconds / total seconds. The lower left or right total wins. Differences under one millisecond count as a tie. A separate score sums side seconds × |sin(relative angle)| × cos(elevation), normalized to 100 over the full trip. This approximates projection on a vertical window. It does not measure UV, heat or a probability of sunburn.

Timezone lookup uses tzfpy and the IANA database. Nonexistent spring-forward departures fail validation. Repeated fall-back departures use the earlier occurrence. Comparisons shift the instant by one elapsed hour. Arrival uses the destination zone. The departure defaults follow the device clock for GPS and the origin time zone for selected cities and search results. Editing the date or time freezes both fields.

## Request flow
```mermaid
sequenceDiagram
  participant U as Passenger
  participant B as Browser
  participant A as API
  participant R as Router
  U->>B: Select endpoints and local departure
  B->>A: POST /analysis
  A->>A: Validate and convert to UTC
  A->>R: Request road geometry and timing
  R-->>A: Steps and positions
  A->>A: Accumulate exposure by side
  A-->>B: Summary and timed segments
  B-->>U: Seat illustration and route
```

## Vercel deployment
```mermaid
flowchart TD
  GitHub --> Checks[Actions tests]
  Source[SunSeat repository root] --> Vercel[Vercel Hobby]
  Vercel --> Assets[Vite static assets]
  Vercel --> API[Python function mounted at /api]
  Browser --> Assets
  Browser -->|Same origin HTTPS| API
  API --> Router[OSRM or OpenRouteService]
  API --> Geocoder[Nominatim]
  API --> Clouds[Open-Meteo]
```
