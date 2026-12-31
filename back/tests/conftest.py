import os

os.environ["DATABASE_URL"] = os.environ.get(
    "DATABASE_URL_PRUEBAS", "postgresql://museo:museo-local@localhost:5432/museo_pruebas"
)
os.environ["CLOUDINARY_CLOUD_NAME"] = "museo"
os.environ["CLOUDINARY_API_KEY"] = "llave"
os.environ["CLOUDINARY_API_SECRET"] = "secreto"
os.environ["CRON_SECRET"] = "cron"
os.environ["CLERK_ISSUER"] = "https://clerk.prueba"

import pytest
from alembic import command
from alembic.config import Config as ConfigAlembic
from fastapi.testclient import TestClient
from sqlalchemy import text

from app.auth import clerk_id_actual
from app.db import Base, SessionLocal, engine
from app.main import app
from app.models import Rol, Usuario

FICHA = {
    "categoria": "Aves",
    "especie_nombre": "gryphus",
    "nombre_comun": "Cóndor de los Andes",
    "nombre_cientifico": "Vultur gryphus",
}


@pytest.fixture(scope="session", autouse=True)
def esquema():
    assert engine.url.database.endswith("_pruebas"), "Las pruebas borran la base"
    with engine.begin() as c:
        c.execute(text("drop schema public cascade; create schema public"))
    command.upgrade(ConfigAlembic("alembic.ini"), "head")


@pytest.fixture(autouse=True)
def limpiar(esquema):
    yield
    with engine.begin() as c:
        tablas = ", ".join(Base.metadata.tables)
        c.execute(text(f"truncate {tablas} restart identity cascade"))


@pytest.fixture
def db():
    with SessionLocal() as sesion:
        yield sesion


class Cliente:
    """Cliente que actúa como una cuenta (o como visitante, sin cuenta)."""

    def __init__(self, clerk_id: str | None = None):
        self.clerk_id = clerk_id
        self.http = TestClient(app)

    def pedir(self, metodo: str, ruta: str, esperado: int = 200, **kw):
        if self.clerk_id:
            app.dependency_overrides[clerk_id_actual] = lambda: self.clerk_id
        else:
            app.dependency_overrides.clear()
        r = self.http.request(metodo, f"/api/v1{ruta}", **kw)
        assert r.status_code == esperado, r.text
        return r

    def __call__(self, *args, **kw):
        r = self.pedir(*args, **kw)
        return r.json() if r.content else None


@pytest.fixture
def cuentas(db):
    for nombre, rol in (
        ("ana", Rol.ADMIN),
        ("beto", Rol.ADMIN),
        ("sara", Rol.SUPER_ADMIN),
        ("nuevo", None),
    ):
        db.add(Usuario(clerk_id=nombre, correo=f"{nombre}@prueba.co", nombre=nombre, rol=rol))
    db.commit()
    yield {n: Cliente(n) for n in ("ana", "beto", "sara", "nuevo")} | {"visitante": Cliente()}
    app.dependency_overrides.clear()


@pytest.fixture
def ana(cuentas):
    return cuentas["ana"]


@pytest.fixture
def visitante(cuentas):
    return cuentas["visitante"]


def foto(nombre: str, orden: int = 1) -> dict:
    public_id = f"museo-biologia/{nombre}"
    url = f"https://res.cloudinary.com/museo/image/upload/v1/{public_id}.jpg"
    return {"orden": orden, "public_id": public_id, "url": url}


@pytest.fixture
def publicada(ana):
    """Ficha con una foto y la versión 1 publicada."""
    ficha = ana("POST", "/fichas", 201, json=FICHA)
    ana("PUT", f"/fichas/{ficha['id']}/versiones/1/imagenes", json=foto("uno"))
    return ana("POST", f"/fichas/{ficha['id']}/versiones/1/publicada")
