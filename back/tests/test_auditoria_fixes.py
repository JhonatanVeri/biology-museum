import csv
import io

import pytest
from pydantic import ValidationError

from app import cloudinary, documentos, visitas
from app.config import Config
from app.models import Especie, EventoRecorrido, ahora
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


def test_los_eventos_de_recorrido_tienen_limite(ana, visitante, publicada, db, monkeypatch):
    monkeypatch.setattr(visitas, "POR_FICHA_POR_HORA", 3)
    paradas = [{"especie_id": publicada["id"]}]
    creado = ana(
        "POST", "/recorridos", 201, json={"nombre": "R", "publicado": True, "paradas": paradas}
    )
    for _ in range(6):
        ruta = f"/publico/recorridos/{creado['codigo']}/eventos"
        visitante("POST", ruta, 204, json={"termino": True})
    assert db.query(EventoRecorrido).count() == 3


def test_las_descargas_publicas_tienen_limite(visitante, publicada, monkeypatch):
    monkeypatch.setattr(visitas, "DESCARGAS_POR_HORA", 1)
    monkeypatch.setattr(documentos, "_foto", lambda url: _jpg())
    ruta = f"/publico/fichas/{publicada['codigo']}/descargas/pdf?idioma=en"
    assert "s-maxage" in visitante.pedir("GET", ruta).headers["Cache-Control"]
    visitante.pedir("GET", ruta, 429)


def test_direcciones_invalidas_no_dan_500(visitante):
    visitante.pedir("GET", "/publico/fichas?buscar=a%00b", 400)
    visitante.pedir("GET", "/publico/fichas/a%00b", 400)
    visitante.pedir("GET", "/publico/fichas?pagina=10000000000000000000", 422)


def test_el_csv_no_lleva_formulas(ana, publicada):
    ruta = f"/fichas/{publicada['id']}/versiones/1"
    ana("PUT", ruta, json=FICHA | {"colector": "=1+1"})
    r = ana.pedir("GET", "/fichas/darwin-core")
    (fila,) = csv.DictReader(io.StringIO(r.content.decode("utf-8-sig")))
    assert fila["recordedBy"] == "'=1+1"


def test_la_categoria_no_se_duplica_por_mayusculas(ana):
    assert (
        ana("POST", "/fichas", 201, json=FICHA | {"categoria": "aves"})["versiones"][0]["categoria"]
        == "Aves"
    )


def test_produccion_exige_variables(monkeypatch):
    monkeypatch.setenv("VERCEL_ENV", "production")
    with pytest.raises(ValidationError, match="ENTORNO"):
        Config(entorno="desarrollo")


def test_la_purga_sigue_aunque_una_falle(ana, visitante, publicada, db, monkeypatch):
    otra = ana("POST", "/fichas", 201, json=FICHA)
    for ficha in (publicada, otra):
        ana("DELETE", f"/fichas/{ficha['id']}", 204)
    for especie in db.query(Especie):
        especie.eliminada_en = ahora().replace(year=2000)
    db.commit()
    monkeypatch.setattr(cloudinary, "borrar", lambda _: False)
    cabeceras = {"Authorization": "Bearer cron"}
    r = visitante("GET", "/tareas/purgar", headers=cabeceras)
    assert r == {"borradas": 1, "pendientes": 1}


def _jpg() -> bytes:
    from PIL import Image

    salida = io.BytesIO()
    Image.new("RGB", (40, 30), "green").save(salida, "JPEG")
    return salida.getvalue()


def _publicar(ana, **datos):
    ficha = ana("POST", "/fichas", 201, json=FICHA | datos)
    ana("PUT", f"/fichas/{ficha['id']}/versiones/1/imagenes", json=foto("lugar"))
    return ana("POST", f"/fichas/{ficha['id']}/versiones/1/publicada")
