from app import visitas
from app.models import Visita
from tests.conftest import FICHA


def test_la_busqueda_no_distingue_tildes(ana, visitante, publicada):
    for texto in ("condor", "CÓNDOR", "Cóndor", "vultur"):
        assert visitante("GET", "/publico/fichas", params={"buscar": texto})["total"] == 1
        assert ana("GET", "/fichas", params={"buscar": texto})["total"] == 1
    assert visitante("GET", "/publico/fichas", params={"buscar": "%"})["total"] == 0


def test_las_visitas_tienen_un_limite(visitante, publicada, db, monkeypatch):
    monkeypatch.setattr(visitas, "POR_FICHA_POR_HORA", 3)
    for _ in range(6):
        ruta = f"/publico/fichas/{publicada['codigo']}/visitas"
        visitante("POST", ruta, 204, json={"origen": "qr"})
    guardadas = db.query(Visita).all()
    assert len(guardadas) == 3
    # No se guarda la IP, solo un resumen
    assert all(len(v.visitante) == 64 for v in guardadas)


def test_se_busca_tambien_por_el_nombre_en_ingles(ana, visitante, publicada):
    ficha = FICHA | {"nombre_comun_en": "Andean condor", "resumen_sencillo": "Un ave muy grande."}
    ana("PUT", f"/fichas/{publicada['id']}/versiones/1", json=ficha)
    (hallada,) = visitante("GET", "/publico/fichas", params={"buscar": "andean"})["fichas"]
    assert hallada["nombre_comun_en"] == "Andean condor"
    ficha = visitante("GET", f"/publico/fichas/{publicada['codigo']}")
    assert ficha["resumen_sencillo"] == "Un ave muy grande."
