def summarize(samples):
    duration = dict.fromkeys(["left", "right", "front", "rear", "night"], 0.0)
    scores = {"left": 0.0, "right": 0.0}
    for row in samples:
        side, seconds = row["side"], row["seconds"]
        duration[side] += seconds
        if side in scores:
            scores[side] += seconds * row["weight"]
    total = sum(duration.values())
    if not total:
        raise ValueError("No timed road segments")
    return dict(
        seconds=total,
        duration=duration,
        percent={k: 100 * v / total for k, v in duration.items()},
        score={k: 100 * v / total for k, v in scores.items()},
    )


def recommend(duration):
    diff = duration["left"] - duration["right"]
    return "either" if abs(diff) < 0.001 else "right" if diff > 0 else "left"
