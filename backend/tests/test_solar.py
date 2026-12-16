from datetime import datetime, UTC
from app.solar import solar


def test_equinox():
    def sun(hour):
        return solar((0, 0), datetime(2026, 3, 20, hour, tzinfo=UTC))

    assert 89 < sun(7)["azimuth"] < 91
    assert 87 < sun(12)["elevation"] < 90
    assert sun(0)["side"] == "night"
    assert sun(17)["side"] == "left"
