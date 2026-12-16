from astral import Observer
from astral.sun import azimuth, elevation

from .direction import classify


def solar(point, at, bearing=0, tolerance=15):
    obs = Observer(point[1], point[0])
    az = azimuth(obs, at)
    el = elevation(obs, at, with_refraction=False)
    return dict(
        azimuth=az,
        elevation=el,
        bearing=bearing,
        **classify(az, el, bearing, tolerance),
    )
