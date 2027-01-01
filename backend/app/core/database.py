import os
from pathlib import Path
from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker

BASE_DIR = Path(__file__).resolve().parent.parent.parent
env_db_url = os.getenv("DATABASE_URL")

if env_db_url:
    DATABASE_URL = env_db_url
elif os.getenv("VERCEL") or os.getenv("VERCEL_ENV"):
    DATABASE_URL = "sqlite:////tmp/reseller_pro.db"
else:
    DATABASE_URL = f"sqlite:///{BASE_DIR / 'reseller_pro.db'}"

connect_args = {"check_same_thread": False} if DATABASE_URL.startswith("sqlite") else {}

engine = create_engine(
    DATABASE_URL,
    connect_args=connect_args,
    future=True,
)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine, future=True)
Base = declarative_base()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
