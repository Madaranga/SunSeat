import os
import time
from functools import lru_cache
from threading import Lock

from .providers import fetch
from .models import zone

lock = Lock()
next_request = 0.0


@lru_cache(maxsize=512)
def lookup(q):
    global next_request
    if time.monotonic() < next_request:
        time.sleep(next_request - time.monotonic())
    base = os.getenv("NOMINATIM_URL", "https://nominatim.openstreetmap.org")
    try:
        # Bias towards Sri Lanka without excluding worldwide results.
        data = fetch(
            base + "/search",
            params=dict(
                q=q, format="jsonv2", limit=6,
                viewbox="79.5,9.9,82.0,5.8", bounded=0,
            ),
        )
    finally:
        next_request = time.monotonic() + 1.05
    results = []
    for place in data:
        point = [float(place["lon"]), float(place["lat"])]
        results.append(dict(name=place["display_name"], point=point, timezone=str(zone(point))))
    return results


@lru_cache(maxsize=256)
def suggest(q):
    base = os.getenv("PHOTON_URL", "https://photon.komoot.io").rstrip("/")
    data = fetch(
        base + "/api/",
        params=dict(q=q, lat=7.87, lon=80.77, lang="en", limit=12),
    )
    results = []
    seen = set()
    for feature in data.get("features", []):
        props = feature.get("properties", {})
        point = feature.get("geometry", {}).get("coordinates", [])
        if len(point) != 2 or not all(isinstance(x, (int, float)) for x in point):
            continue
        street = " ".join(filter(None, [props.get("housenumber"), props.get("street")]))
        parts = [props.get("name"), street, props.get("city"), props.get("state"),
                 props.get("country")]
        if not any(parts[:3]):
            continue
        name = ", ".join(dict.fromkeys(filter(None, parts)))
        if name in seen:
            continue
        seen.add(name)
        results.append(dict(name=name, point=point, timezone=str(zone(point))))
    results.sort(key=lambda p: p["timezone"] != "Asia/Colombo")
    return results[:8]
