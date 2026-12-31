import time

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import rsa
from fastapi.testclient import TestClient

from app import auth
from app.main import app

LLAVE = rsa.generate_private_key(public_exponent=65537, key_size=2048)


@pytest.fixture
def clerk(monkeypatch):
    class Llaves:
        def get_signing_key_from_jwt(self, _):
            return type("K", (), {"key": LLAVE.public_key()})

    monkeypatch.setattr(auth, "_llaves", lambda _: Llaves())


def pedir(**cambios):
    datos = {
        "sub": "ana",
        "iss": "https://clerk.prueba",
        "azp": "http://localhost:3000",
        "exp": time.time() + 60,
    } | cambios
    token = jwt.encode(datos, LLAVE, algorithm="RS256")
    r = TestClient(app).get("/api/v1/cuenta", headers={"Authorization": f"Bearer {token}"})
    return r.status_code


def test_token_valido(cuentas, clerk):
    assert pedir() == 200


@pytest.mark.parametrize(
    "malo",
    [
        {"exp": time.time() - 3600},
        {"iss": "https://otro.sitio"},
        {"azp": "https://sitio.malo"},
    ],
)
def test_token_rechazado(cuentas, clerk, malo):
    assert pedir(**malo) == 401


@pytest.mark.parametrize(
    ("ruta", "permitidos"),
    [
        ("/fichas", {"ana"}),
        ("/estadisticas", {"ana"}),
        ("/usuarios", {"sara"}),
        ("/sistema", {"sara"}),
        ("/auditoria", {"ana", "sara"}),
        ("/cuenta", {"ana", "sara", "nuevo"}),
    ],
)
def test_cada_rol_entra_solo_a_lo_suyo(cuentas, ruta, permitidos):
    for quien in ("ana", "sara", "nuevo"):
        cuentas[quien]("GET", ruta, 200 if quien in permitidos else 403)
    cuentas["visitante"]("GET", ruta, 401)


def test_super_admin_gestiona_cuentas_pero_no_la_suya(cuentas):
    sara = cuentas["sara"]
    ids = {u["nombre"]: u["id"] for u in sara("GET", "/usuarios")}
    assert sara("PATCH", f"/usuarios/{ids['nuevo']}", json={"rol": "admin"})["rol"] == "admin"
    cuentas["nuevo"]("GET", "/fichas")
    sara("PATCH", f"/usuarios/{ids['nuevo']}", json={"activo": False})
    cuentas["nuevo"]("GET", "/fichas", 403)
    sara("PATCH", f"/usuarios/{ids['sara']}", 409, json={"rol": None})
