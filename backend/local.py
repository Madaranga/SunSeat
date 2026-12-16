from pathlib import Path
from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
from app.main import app

site = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
site.mount("/api", app)
site.mount(
    "/",
    StaticFiles(
        directory=Path(__file__).resolve().parents[1] / "frontend" / "dist", html=True
    ),
)
