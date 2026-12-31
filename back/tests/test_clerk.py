import httpx
import pytest

from app import clerk
from app.config import get_config

SESION = {
    "id": "sess_1",
    "status": "active",
    "created_at": 1_798_000_000_000,
    "last_active_at": 1_798_000_600_000,
    "latest_activity": {
        "browser_name": "Chrome",
        "device_type": "Windows",
        "city": "Pamplona",
        "country": "CO",
    },
}


@pytest.fixture
def respuesta(monkeypatch):
    """Lo que devuelve Clerk; las pruebas lo cambian."""
    estado = {"codigo": 200, "json": []}

    def get(url, **_):
        peticion = httpx.Request("GET", url)
        return httpx.Response(estado["codigo"], json=estado["json"], request=peticion)

    monkeypatch.setattr(clerk.httpx, "get", get)
    monkeypatch.setattr(get_config(), "clerk_secret_key", "secreta")
    return estado


def ruta_de(sara, nombre):
    usuario = next(u for u in sara("GET", "/usuarios") if u["nombre"] == nombre)
    return f"/usuarios/{usuario['id']}/sesiones"


@pytest.mark.parametrize("paginada", [True, False])
def test_historial_de_sesiones(cuentas, respuesta, paginada):
    vieja = SESION | {
        "id": "sess_0",
        "status": "ended",
        "last_active_at": 1_797_000_000_000,
        "latest_activity": None,
    }
    lista = [vieja, SESION]
    respuesta["json"] = {"data": lista, "total_count": 2} if paginada else lista
    sara = cuentas["sara"]
    primera, segunda = sara("GET", ruta_de(sara, "ana"))
    assert (primera["id"], primera["activa"]) == ("sess_1", True)
    assert primera["dispositivo"] == "Chrome, Windows"
    assert primera["lugar"] == "Pamplona, CO"
    assert (segunda["activa"], segunda["dispositivo"]) == (False, "")


def test_solo_el_super_admin_ve_sesiones(cuentas, respuesta):
    cuentas["ana"]("GET", ruta_de(cuentas["sara"], "ana"), 403)


def test_avisa_si_clerk_falla(cuentas, respuesta):
    respuesta["codigo"] = 500
    cuentas["sara"]("GET", ruta_de(cuentas["sara"], "ana"), 503)


def test_registro_toma_los_datos_de_clerk(cuentas, respuesta):
    cliente = cuentas["ana"]
    cliente.clerk_id = "recien_llegado"
    respuesta["json"] = {
        "first_name": "Luz",
        "last_name": None,
        "primary_email_address_id": "b",
        "email_addresses": [
            {"id": "a", "email_address": "otro@x.co"},
            {"id": "b", "email_address": "luz@x.co"},
        ],
    }
    cuenta = cliente("POST", "/cuenta/registro")
    assert (cuenta["nombre"], cuenta["correo"], cuenta["rol"]) == ("Luz", "luz@x.co", None)
    assert cliente("POST", "/cuenta/registro")["id"] == cuenta["id"]
