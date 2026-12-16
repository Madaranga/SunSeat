from app.geo import motion


def test_compass():
    for expected, dest in enumerate([(0, 1), (1, 0), (0, -1), (-1, 0)]):
        heading, distance = motion((0, 0), dest)
        assert heading == expected * 90
        assert 111000 < distance < 112000
    assert motion((179, 0), (-179, 0))[0] == 90
