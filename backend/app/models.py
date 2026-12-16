from datetime import UTC
from typing import Annotated
from zoneinfo import ZoneInfo

from pydantic import AwareDatetime, BaseModel, Field, NaiveDatetime, model_validator
from tzfpy import get_tz

from .geo import motion

Point = tuple[
    Annotated[float, Field(ge=-180, le=180)], Annotated[float, Field(ge=-90, le=90)]
]


def zone(point):
    return ZoneInfo(get_tz(*point) or "UTC")


class Route(BaseModel):
    start: Point
    end: Point

    @model_validator(mode="after")
    def distinct(self):
        if motion(self.start, self.end)[1] < 10:
            raise ValueError("Choose two different locations")
        return self


class Boarding(Route):
    departure: AwareDatetime
    tolerance: float = 15

    def instant(self):
        return self.departure.astimezone(UTC)


class Trip(Route):
    departure: NaiveDatetime
    tolerance: float = Field(15, ge=0, le=45)

    @model_validator(mode="after")
    def validate_time(self):
        if not 1900 <= self.departure.year <= 2100:
            raise ValueError("Choose a year from 1900 to 2100")
        local = self.departure.replace(tzinfo=zone(self.start))
        if local.astimezone(UTC).astimezone(local.tzinfo) != local:
            raise ValueError("This time does not exist at the origin")
        return self

    def instant(self):
        return self.departure.replace(tzinfo=zone(self.start)).astimezone(UTC)
