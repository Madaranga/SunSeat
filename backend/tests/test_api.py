from fastapi.testclient import TestClient
from app import main, providers
import httpx

client = TestClient(main.app)
trip = dict(start=[79.86,6.93],end=[80.63,7.29],departure='2026-12-16T08:00')


def test_inputs():
    assert client.get('/health').json()['status']=='ok'
    for body in [{},dict(trip,end=trip['start']),dict(trip,start=[180,95]),
                 dict(trip,departure='bad')]:
        assert client.post('/analysis',json=body).status_code==422
    assert client.get('/search?q=x').status_code==422
    assert client.post('/live',json=dict(previous=[0,0],point=[0,0],elapsed=1,accuracy=120)).status_code==422


def test_outage(monkeypatch):
    def fail(*args,**kwargs):
        raise httpx.ReadTimeout('unavailable')
    monkeypatch.setattr(httpx,'request',fail)
    assert client.post('/route',json=trip).status_code==503


def test_analysis(monkeypatch):
    # Minimal ORS test fixture
    monkeypatch.setenv('ORS_API_KEY','fixture')
    monkeypatch.setattr(providers,'fetch',lambda *args: dict(features=[dict(
        geometry=dict(coordinates=[trip['start'],trip['end']]),
        properties=dict(segments=[dict(distance=100,steps=[dict(way_points=[0,1],duration=60)])]))]))
    assert len(client.post('/compare',json=trip).json())==3
    assert client.post('/analysis',json=trip).json()['seconds']==60
