from collections.abc import Iterator
from typing import Annotated

from fastapi import Depends
from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.config import get_config


class Base(DeclarativeBase):
    pass


# Pocas conexiones por instancia: en Vercel hay muchas instancias y el pooler de Neon las reparte.
# Sin sentencias preparadas, porque el pooler puede cambiar de conexión entre transacciones.
engine = create_engine(
    get_config().url_sqlalchemy,
    pool_size=1,
    max_overflow=4,
    pool_pre_ping=True,
    pool_recycle=300,
    connect_args={"prepare_threshold": None},
)
SessionLocal = sessionmaker(bind=engine, expire_on_commit=False)


def get_db() -> Iterator[Session]:
    with SessionLocal() as db:
        yield db


DB = Annotated[Session, Depends(get_db)]
