import csv
import io

import pytest

from tests.conftest import FICHA, foto

EJEMPLAR = {
    "sala": "2",
    "vitrina": "4",
    "numero_catalogo": "MCN-001",
    "fecha_colecta": "3/5/1998",
    "lugar_colecta": "Vereda El Escorial",
    "colector": "J. Pérez",
    "estado_conservacion": "Preocupación menor",
}


def publicar(ana, **datos):
    ficha = ana("POST", "/fichas", 201, json=FICHA | EJEMPLAR | datos)
    ana("PUT", f"/fichas/{ficha['id']}/versiones/1/imagenes", json=foto("uno"))
    ana("POST", f"/fichas/{ficha['id']}/versiones/1/publicada")
    return ficha["codigo"]


def test_el_publico_ve_la_sala_y_los_datos_de_colecta(ana, visitante):
    codigo = publicar(ana)
    ficha = visitante("GET", f"/publico/fichas/{codigo}")
    assert (ficha["sala"], ficha["vitrina"]) == ("2", "4")
    assert ficha["fecha_colecta"] == "1998-05-03"
    assert ficha["lugar_colecta"] == "Vereda El Escorial"


@pytest.mark.parametrize("estado", ["Vulnerable", "En peligro crítico", "EN"])
def test_no_se_publica_donde_vive_una_especie_amenazada(ana, visitante, estado):
    codigo = publicar(ana, estado_conservacion=estado)
    assert visitante("GET", f"/publico/fichas/{codigo}")["lugar_colecta"] == ""
    r = ana.pedir("GET", "/fichas/darwin-core")
    (fila,) = csv.DictReader(io.StringIO(r.content.decode("utf-8-sig")))
    assert (fila["catalogNumber"], fila["locality"]) == ("MCN-001", "")


def test_la_fecha_de_colecta_se_valida(ana):
    for fecha in ("1998", "1998-05"):
        ana("POST", "/fichas", 201, json=FICHA | {"fecha_colecta": fecha})
    for fecha in ("ayer", "1998-13", "1998-02-30"):
        ana("POST", "/fichas", 422, json=FICHA | {"fecha_colecta": fecha})
