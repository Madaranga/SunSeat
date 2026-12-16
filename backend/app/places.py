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
        data = fetch(base + "/search", params=dict(q=q, format="jsonv2", limit=6))
    finally:
        next_request = time.monotonic() + 1.05
    results = []
    for place in data:
        point = [float(place["lon"]), float(place["lat"])]
        results.append(dict(name=place["display_name"], point=point, timezone=str(zone(point))))
    return results
