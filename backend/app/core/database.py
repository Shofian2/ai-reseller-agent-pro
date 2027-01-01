import os
from pathlib import Path
from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker

BASE_DIR = Path(__file__).resolve().parent.parent.parent
env_db_url = (os.getenv("DATABASE_URL") or "").strip().strip("'\"")
if env_db_url.startswith("psql "):
    env_db_url = env_db_url[5:].strip().strip("'\"")

if env_db_url:
    if env_db_url.startswith("postgres://"):
        env_db_url = env_db_url.replace("postgres://", "postgresql://", 1)
    DATABASE_URL = env_db_url
elif os.getenv("VERCEL") or os.getenv("VERCEL_ENV"):
    DATABASE_URL = "sqlite:////tmp/reseller_pro.db"
else:
    DATABASE_URL = f"sqlite:///{BASE_DIR / 'reseller_pro.db'}"

is_sqlite = DATABASE_URL.startswith("sqlite")
engine_kwargs = {"future": True}
if is_sqlite:
    engine_kwargs["connect_args"] = {"check_same_thread": False}
else:
    engine_kwargs["pool_pre_ping"] = True
    engine_kwargs["pool_recycle"] = 300

engine = create_engine(DATABASE_URL, **engine_kwargs)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine, future=True)
Base = declarative_base()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
