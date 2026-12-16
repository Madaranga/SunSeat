import os
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware

load_dotenv()
app = FastAPI(title='SunSeat')
app.add_middleware(CORSMiddleware, allow_methods=['GET','POST'], allow_headers=['Content-Type'],
                   allow_origins=os.getenv('CORS_ORIGINS','http://localhost:5173,http://127.0.0.1:5173').split(','))


@app.get('/health')
def health():
    return {'status':'ok'}


from .models import Trip, Route
from .analysis import analyze
from .providers import road


@app.post('/route')
def route(pair: Route):
    return road(pair)


@app.post('/analysis')
def analysis(trip: Trip):
    return analyze(trip,road(trip))


@app.post('/compare')
def compare(trip: Trip):
    path = road(trip)
    return [analyze(trip,path,i,False) for i in (-60,0,60)]
