from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(
    title="AI Reseller Agent Pro",
    version="0.1.0",
    description="Free Automated Multi-Agent Reseller Business Platform",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
def root():
    return {"message": "AI Reseller Agent Pro Backend is running"}


@app.get("/api/v1/health")
def health_check():
    return {
        "status": "ok",
        "app": "AI Reseller Agent Pro",
        "phase": 1,
    }