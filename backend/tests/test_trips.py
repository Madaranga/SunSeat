import pytest
from app.analysis import analyze
from app.models import Trip

# Synthetic geometry for tests only. No road service required.
C, K, G, J = (79.8612, 6.9271), (80.6337, 7.2906), (80.217, 6.053), (80.025, 9.661)


@pytest.mark.parametrize("a,b", [(C, K), (K, C), (C, G), (G, C), (C, J)])
@pytest.mark.parametrize("hour", [8, 12, 17, 22])
def test_trip(a, b, hour):
    trip = Trip(start=a, end=b, departure=f"2026-04-10T{hour:02}:00")
    data = analyze(
        trip,
        dict(
            points=[a, (80, 7), b], steps=[(0, 2, 3600)], distance=1, provider="fixture"
        ),
    )
    assert data["origin"] == "Asia/Colombo"
    assert data["arrival"].hour == hour + 1
    assert sum(data["percent"].values()) == pytest.approx(100)
    if hour == 22:
        assert data["best"] == "either"
        assert data["percent"]["night"] == 100
    else:
        assert data["percent"]["night"] == 0
