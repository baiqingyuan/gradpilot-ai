"""Placeholder contract for a future official-source collector.

No remote URLs are fetched and no data is published in Sprint 1.
"""
from uuid import UUID
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel

app = FastAPI(title="GradPilot Official Information Service", version="0.1.0")

class Health(BaseModel):
    status: str
    collector: str

@app.get('/health', response_model=Health)
def health():
    return Health(status='ok', collector='not configured')

@app.post('/sources/{source_id}/checks', status_code=501)
def request_check(source_id: UUID):
    raise HTTPException(status_code=501, detail='Collector not configured; no request was performed')
