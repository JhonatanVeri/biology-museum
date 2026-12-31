import pytest

from app import cloudinary
from tests.conftest import FICHA, foto


@pytest.mark.parametrize(
    "estado",
    ["", "Amenazada", "VU (UICN)", "CR (Libro Rojo)", "Críticamente amenazada", "Endangered"],
)
def test_lugar_oculto_ante_la_duda(ana, visitante, estado):
    publicada = _publicar(ana, estado_conservacion=estado, lugar_colecta="Vereda")
    assert visitante("GET", f"/publico/fichas/{publicada['codigo']}")["lugar_colecta"] == ""


@pytest.mark.parametrize("estado", ["Preocupación menor", "  CASI AMENAZADA ", "LC"])
def test_lugar_publico_sin_riesgo(ana, visitante, estado):
    publicada = _publicar(ana, estado_conservacion=estado, lugar_colecta="Vereda")
    assert visitante("GET", f"/publico/fichas/{publicada['codigo']}")["lugar_colecta"] == "Vereda"


def test_no_se_pisa_una_ficha(cuentas, publicada):
    ana, beto = cuentas["ana"], cuentas["beto"]
    ruta = f"/fichas/{publicada['id']}/versiones/1"
    base = publicada["versiones"][0]["huella"]
    # Cambiar una foto no toca el texto: no es un conflicto
    ana("PUT", f"{ruta}/imagenes", json=foto("otra"))
    guardada = ana("PUT", f"{ruta}?base={base}", json=FICHA | {"medidas": "de ana"})
    beto("PUT", f"{ruta}?base={base}", 409, json=FICHA | {"autor": "beto"})
    nueva = guardada["versiones"][0]["huella"]
    final = beto("PUT", f"{ruta}?base={nueva}", json=FICHA | {"medidas": "de ana", "autor": "b"})
    assert final["versiones"][0]["medidas"] == "de ana"


def test_no_se_pisa_un_recorrido(cuentas, publicada):
    ana, beto = cuentas["ana"], cuentas["beto"]
    cuerpo = {"nombre": "Aves", "paradas": [{"especie_id": publicada["id"]}]}
    creado = ana("POST", "/recorridos", 201, json=cuerpo)
    ruta = f"/recorridos/{creado['id']}?base={creado['huella']}"
    guardado = ana("PUT", ruta, json=cuerpo | {"nombre": "Aves andinas"})
    beto("PUT", ruta, 409, json=cuerpo | {"nombre": "Otro"})
    beto("PUT", f"/recorridos/{creado['id']}?base={guardado['huella']}", json=cuerpo)


def test_la_url_debe_ser_la_del_archivo():
    buena = foto("abcdef")
    assert cloudinary.es_nuestra(buena["public_id"], buena["url"])
    assert not cloudinary.es_nuestra("museo-biologia/abc", buena["url"])
    assert not cloudinary.es_nuestra(buena["public_id"], buena["url"] + "?x=1")


def test_portada_y_fichas_no_comparten_archivo(cuentas, publicada):
    portada = foto("portada")
    cuentas["sara"]("POST", "/galeria", 201, json={k: portada[k] for k in ("public_id", "url")})
    ruta = f"/fichas/{publicada['id']}/versiones/1/imagenes"
    cuentas["ana"]("PUT", ruta, 409, json=portada)


def _publicar(ana, **datos):
    ficha = ana("POST", "/fichas", 201, json=FICHA | datos)
    ana("PUT", f"/fichas/{ficha['id']}/versiones/1/imagenes", json=foto("lugar"))
    return ana("POST", f"/fichas/{ficha['id']}/versiones/1/publicada")
