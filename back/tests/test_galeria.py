import pytest

from app import cloudinary
from tests.conftest import foto


@pytest.fixture(autouse=True)
def borradas(monkeypatch):
    lista = []
    monkeypatch.setattr(cloudinary, "borrar", lambda f: lista.append(f) or True)
    return lista


def datos(nombre):
    return {k: v for k, v in foto(nombre).items() if k != "orden"}


def nombres(urls):
    return [u.rsplit("/", 1)[1].removesuffix(".jpg") for u in urls]


def test_completa_con_fotos_del_catalogo(cuentas, visitante, publicada):
    assert nombres(visitante("GET", "/publico/galeria")) == ["uno"]
    cuentas["sara"]("POST", "/galeria", 201, json=datos("a"))
    assert nombres(visitante("GET", "/publico/galeria")) == ["a", "uno"]
    for n in "bcd":
        cuentas["sara"]("POST", "/galeria", 201, json=datos(n))
    assert nombres(visitante("GET", "/publico/galeria")) == ["a", "b", "c", "d"]


def test_ordenar_y_quitar(cuentas, visitante, borradas):
    sara = cuentas["sara"]
    for n in "abc":
        fotos = sara("POST", "/galeria", 201, json=datos(n))
    ids = [f["id"] for f in fotos]
    sara("PUT", "/galeria/orden", json={"ids": ids[::-1]})
    assert nombres(visitante("GET", "/publico/galeria")) == ["c", "b", "a"]
    sara("PUT", "/galeria/orden", 409, json={"ids": ids[:2]})
    sara("PUT", "/galeria/orden", 409, json={"ids": [ids[0]] * 3})
    sara("DELETE", f"/galeria/{ids[1]}")
    assert nombres(visitante("GET", "/publico/galeria")) == ["c", "a"]
    assert borradas == ["museo-biologia/b"]


def test_limites(cuentas, publicada):
    sara = cuentas["sara"]
    sara("POST", "/galeria", 422, json={"public_id": "x", "url": "https://otro.sitio/x.jpg"})
    sara("POST", "/galeria", 409, json=datos("uno"))  # ya es de una ficha
    for n in range(12):
        sara("POST", "/galeria", 201, json=datos(f"g{n}"))
    sara("POST", "/galeria", 409, json=datos("g12"))


def test_solo_el_super_admin(cuentas):
    for metodo, ruta in (("GET", "/galeria"), ("POST", "/galeria/firma")):
        cuentas["ana"](metodo, ruta, 403)
        cuentas["visitante"](metodo, ruta, 401)
