from .geo import motion


def timed_edges(points, steps):
    for start, end, seconds in steps:
        edges = [
            (a, b, *motion(a, b))
            for a, b in zip(points[start:end], points[start + 1 : end + 1])
        ]
        length = sum(e[3] for e in edges)
        for a, b, heading, distance in edges:
            if distance and seconds > 0:
                yield a, b, heading, seconds * distance / length
