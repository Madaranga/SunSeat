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
