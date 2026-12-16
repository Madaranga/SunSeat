import os

import httpx
from fastapi import HTTPException


def fetch(url, body=None, **kwargs):
    headers = {
        "User-Agent": os.getenv("USER_AGENT", "SunSeat/1.0 (local journey planner)")
    }
    if body:
        headers["Authorization"] = os.environ["ORS_API_KEY"]
    try:
        r = httpx.request(
            "POST" if body else "GET",
            url,
            json=body,
            headers=headers,
            timeout=30,
            **kwargs,
        )
        r.raise_for_status()
        return r.json()
    except (httpx.HTTPError, ValueError):
        raise HTTPException(
            503,
            "Provider unavailable or no route found. Check the locations and retry.",
        )


def osrm(data):
    route = data["routes"][0]
    durations = route["legs"][0]["annotation"]["duration"]
    return dict(
        points=route["geometry"]["coordinates"],
        distance=route["distance"],
        steps=[(i, i + 1, t) for i, t in enumerate(durations)],
        provider="OSRM",
    )


def road(pair):
    try:
        result = _road(pair)
        points, steps = result["points"], result["steps"]
        if len(points) < 2 or any(
            not 0 <= i <= j < len(points) or t < 0 for i, j, t in steps
        ):
            raise ValueError()
        if sum(t for i, j, t in steps) > 604800:
            raise HTTPException(422, "Split journeys longer than a week")
        return result
    except (ValueError, KeyError, IndexError, TypeError):
        raise HTTPException(502, "Routing provider returned incomplete geometry")


def _road(pair):
    if os.getenv("ORS_API_KEY"):
        data = fetch(
            "https://api.openrouteservice.org/v2/directions/driving-car/geojson",
            dict(coordinates=[pair.start, pair.end]),
        )
        feature = data["features"][0]
        leg = feature["properties"]["segments"][0]
        result = dict(
            points=feature["geometry"]["coordinates"],
            distance=leg["distance"],
            steps=[(*s["way_points"], s["duration"]) for s in leg["steps"]],
            provider="OpenRouteService",
        )
    else:
        coords = ";".join(f"{x},{y}" for x, y in [pair.start, pair.end])
        base = os.getenv("OSRM_URL", "https://router.project-osrm.org")
        result = osrm(
            fetch(
                f"{base}/route/v1/driving/{coords}?overview=full&geometries=geojson&annotations=duration"
            )
        )
    if not result["distance"] or not any(step[2] for step in result["steps"]):
        raise HTTPException(422, "Choose different road locations")
    if len(result["points"]) > 60000:
        raise HTTPException(422, "Please split this trip into shorter journeys")
    return result
