from math import cos, radians, sin


def classify(azimuth, elevation, bearing, tolerance=15):
    angle = (azimuth - bearing + 360) % 360
    if elevation <= 0:
        side = "night"
    elif min(angle, 360 - angle) <= tolerance:
        side = "front"
    elif abs(angle - 180) <= tolerance:
        side = "rear"
    else:
        side = "right" if angle < 180 else "left"
    weight = (
        abs(sin(radians(angle))) * cos(radians(elevation))
        if side in ("right", "left")
        else 0
    )
    return dict(angle=angle, side=side, weight=weight)
