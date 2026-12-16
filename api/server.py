"""Single same-origin ASGI entry point for Vercel."""
import os

from fastapi import FastAPI
from fastapi.middleware.gzip import GZipMiddleware

os.environ.setdefault("USER_AGENT", "SunSeat/1.0 (https://github.com/Madaranga/SunSeat)")
from backend.app.main import app as routes

app = FastAPI(openapi_url=None)
app.add_middleware(GZipMiddleware, minimum_size=1024)
app.mount("/api", routes)
