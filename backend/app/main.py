import os
from datetime import UTC, datetime

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import AwareDatetime, BaseModel, Field

from .analysis import analyze
from .geo import motion
from .models import Boarding, Point, Route, Trip
from .places import lock, lookup, suggest
from .providers import fetch, road
from .solar import solar

load_dotenv()
app = FastAPI(title="SunSeat")
app.add_middleware(
    CORSMiddleware,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
    allow_origins=os.getenv(
        "CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
    ).split(","),
)


@app.get("/health")
def health():
    return {"status": "ok"}


@app.post("/route")
def route(pair: Route):
    return road(pair)


@app.post("/analysis")
def analysis(trip: Trip):
    return analyze(trip, road(trip))


@app.post("/ride")
def ride(pair: Route):
    # Capture boarding time in UTC, including repeated local clock hours.
    trip = Boarding(**pair.model_dump(), departure=datetime.now(UTC))
    return analyze(trip, road(pair))


@app.post("/compare")
def compare(trip: Trip):
    path = road(trip)
    return [analyze(trip, path, i, False) for i in (-60, 0, 60)]


class Observation(BaseModel):
    point: Point
    at: AwareDatetime
    bearing: float = Field(0, ge=0, lt=360)


@app.post("/solar")
def position(obs: Observation):
    return solar(obs.point, obs.at, obs.bearing)


class Movement(BaseModel):
    previous: Point
    point: Point
    accuracy: float = Field(ge=0)
    elapsed: float = Field(gt=0)


@app.post("/live")
def live(move: Movement):
    heading, distance = motion(move.previous, move.point)
    if (
        move.accuracy > 50
        or distance < max(12, move.accuracy * 2)
        or distance / move.elapsed > 65
        or move.elapsed > 120
    ):
        raise HTTPException(422, "Waiting for reliable GPS movement")
    return solar(move.point, datetime.now(UTC), heading)


@app.get("/suggest")
def suggestions(q: str = Query(min_length=3, max_length=120)):
    text = q.strip().casefold()
    if len(text) < 3:
        raise HTTPException(422, "Enter at least three characters")
    return suggest(text)


@app.get("/search")
def search(q: str = Query(min_length=2, max_length=120)):
    if len(q.strip()) < 2:
        raise HTTPException(422, "Enter a place name")
    if not lock.acquire(False):
        raise HTTPException(429, "Another search is active. Please retry shortly.")
    try:
        return lookup(q.strip().casefold())
    finally:
        lock.release()


@app.get("/weather")
def weather(lat: float = Query(ge=-90, le=90), lon: float = Query(ge=-180, le=180)):
    return fetch(
        "https://api.open-meteo.com/v1/forecast",
        params=dict(latitude=lat, longitude=lon, current="cloud_cover"),
    )["current"]
