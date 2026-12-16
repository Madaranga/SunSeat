from math import asin, atan2, cos, degrees, radians, sin, sqrt


def motion(a, b):
    # Coordinates are always longitude first.
    x, y = map(radians, a)
    u, v = map(radians, b)
    dx = u - x
    heading = atan2(sin(dx) * cos(v), cos(y) * sin(v) - sin(y) * cos(v) * cos(dx))
    h = sin((v - y) / 2) ** 2 + cos(y) * cos(v) * sin(dx / 2) ** 2
    return degrees(heading) % 360, 12742000 * asin(sqrt(min(1, h)))
