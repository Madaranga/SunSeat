from datetime import timedelta
from math import ceil

from .exposure import recommend, summarize
from .models import zone
from .segments import timed_edges
from .solar import solar


def analyze(trip, road, offset=0, detail=True):
    start = trip.instant() + timedelta(minutes=offset)
    elapsed = 0
    rows = []
    for a, b, heading, seconds in timed_edges(road["points"], road["steps"]):
        n = ceil(seconds / 120)
        for i in range(n):

            def point(t):
                return [x + (y - x) * t / n for x, y in zip(a, b)]

            at = start + timedelta(seconds=elapsed + seconds / (2 * n))
            result = solar(point(i + 0.5), at, heading, trip.tolerance)
            rows.append(
                dict(
                    **result, seconds=seconds / n, at=at, path=[point(i), point(i + 1)]
                )
            )
            elapsed += seconds / n
    stats = summarize(rows)
    origin, destination = zone(trip.start), zone(trip.end)
    return dict(
        **stats,
        best=recommend(stats["duration"]),
        distance=road["distance"],
        provider=road["provider"],
        departure=start.astimezone(origin),
        arrival=(start + timedelta(seconds=elapsed)).astimezone(destination),
        origin=str(origin),
        destination=str(destination),
        segments=rows if detail else [],
    )
