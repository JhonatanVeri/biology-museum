import csv
import io

from tests.conftest import FICHA

CLASIFICACION = {"reino": "Animalia", "filo": "Chordata", "clase": "Aves", "genero": "Vultur"}


def test_darwin_core_solo_publicadas(cuentas, publicada):
    ana = cuentas["ana"]
    ana("PUT", f"/fichas/{publicada['id']}/versiones/1", json=FICHA | CLASIFICACION)
    ana("POST", "/fichas", 201, json=FICHA | {"nombre_comun": "Borrador"})
    r = ana.pedir("GET", "/fichas/darwin-core")
    (fila,) = csv.DictReader(io.StringIO(r.content.decode("utf-8-sig")))
    assert fila["taxonID"] == publicada["codigo"]
    assert (fila["scientificName"], fila["kingdom"]) == ("Vultur gryphus", "Animalia")
    assert (fila["class"], fila["order"], fila["genus"]) == ("Aves", "", "Vultur")
    assert fila["references"].endswith(f"/fichas/{publicada['codigo']}")
    cuentas["sara"]("GET", "/fichas/darwin-core", 403)


def test_la_clasificacion_pasa_a_la_nueva_version(ana, publicada):
    ruta = f"/fichas/{publicada['id']}/versiones"
    ana("PUT", f"{ruta}/1", json=FICHA | CLASIFICACION)
    assert ana("POST", ruta, 201)["versiones"][0]["clase"] == "Aves"
