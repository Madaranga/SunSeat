from app.segments import timed_edges
from app.exposure import summarize, recommend


def test_timing():
    edges = list(
        timed_edges([(0, 0), (1, 0), (3, 0), (3, 1)], [(0, 2, 30), (2, 3, 70)])
    )
    assert [round(e[3]) for e in edges] == [10, 20, 70]
    data = summarize(
        [
            dict(side=s, seconds=e[3], weight=w)
            for s, e, w in zip(["left", "left", "right"], edges, [1, 1, 0.1])
        ]
    )
    assert data["percent"]["right"] == 70
    assert data["score"]["right"] == 7
    assert recommend(data["duration"]) == "left"
    assert recommend(dict(left=0, right=0)) == "either"
