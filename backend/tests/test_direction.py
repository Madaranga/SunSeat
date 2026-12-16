from app.direction import classify


def test_angles():
    for angle, expected in [
        (0, "front"),
        (345, "front"),
        (16, "right"),
        (165, "rear"),
        (180, "rear"),
        (196, "left"),
        (270, "left"),
    ]:
        assert classify(angle, 40, 0)["side"] == expected
    assert classify(1, 20, 0, 0)["side"] == "right"
    assert classify(90, 0, 0)["side"] == "night"
    assert classify(90, 60, 0)["weight"] < 0.51
