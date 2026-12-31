from datetime import timedelta

from app import cloudinary
from app.models import Especie, Imagen, ahora
from tests.conftest import FICHA, foto


def estados(ficha):
    return {v["numero"]: v["estado"] for v in ficha["versiones"]}


def fotos(ficha, numero):
    version = next(v for v in ficha["versiones"] if v["numero"] == numero)
    return [i["url"].rsplit("/", 1)[1] for i in version["imagenes"]]


def test_no_se_publica_sin_imagen(ana, visitante):
    ficha = ana("POST", "/fichas", 201, json=FICHA)
    ana("POST", f"/fichas/{ficha['id']}/versiones/1/publicada", 409)
    visitante("GET", f"/publico/fichas/{ficha['codigo']}", 404)


def test_versiones_y_reversion(ana, visitante, publicada):
    ruta, codigo = f"/fichas/{publicada['id']}", publicada["codigo"]
    ana("POST", f"{ruta}/versiones", 201)
    ana("POST", f"{ruta}/versiones", 409)
    ana("PUT", f"{ruta}/versiones/2", json=FICHA | {"nombre_comun": "Cóndor andino"})
    # El borrador no cambia lo que ve el público
    assert visitante("GET", f"/publico/fichas/{codigo}")["nombre_comun"] == FICHA["nombre_comun"]

    ficha = ana("POST", f"{ruta}/versiones/2/publicada")
    assert estados(ficha) == {2: "publicada", 1: "antigua"}
    assert visitante("GET", f"/publico/fichas/{codigo}")["nombre_comun"] == "Cóndor andino"
    ana("PUT", f"{ruta}/versiones/1", 409, json=FICHA)

    assert estados(ana("POST", f"{ruta}/versiones/1/publicada")) == {2: "antigua", 1: "publicada"}
    assert visitante("GET", f"/publico/fichas/{codigo}")["version"] == 1


def test_privada_sale_del_catalogo(ana, visitante, publicada):
    ana("POST", f"/fichas/{publicada['id']}/versiones/1/privada")
    visitante("GET", f"/publico/fichas/{publicada['codigo']}", 404)
    assert visitante("GET", "/publico/fichas")["total"] == 0
    assert visitante("GET", "/publico/categorias") == []


def test_imagenes_compartidas_entre_versiones(ana, publicada):
    ruta = f"/fichas/{publicada['id']}/versiones"
    ana("PUT", f"{ruta}/1/imagenes", json=foto("dos", 2))
    assert fotos(ana("POST", ruta, 201), 2) == ["uno.jpg", "dos.jpg"]
    ana("PUT", f"{ruta}/2/imagenes", json=foto("nueva"))
    ficha = ana("DELETE", f"{ruta}/2/imagenes/2")
    assert fotos(ficha, 2) == ["nueva.jpg"]
    assert fotos(ficha, 1) == ["uno.jpg", "dos.jpg"]


def test_reglas_de_imagenes(ana, publicada):
    ruta = f"/fichas/{publicada['id']}/versiones/1/imagenes"
    ana("DELETE", f"{ruta}/1", 409)
    ana("PUT", ruta, 422, json=foto("cuatro", 4))
    ana("PUT", ruta, 422, json=foto("x", 2) | {"url": "https://otro.sitio/x.jpg"})


def test_auditoria_campo_por_campo(cuentas, publicada):
    ana, beto, sara = cuentas["ana"], cuentas["beto"], cuentas["sara"]
    ruta = f"/fichas/{publicada['id']}/versiones/1"
    beto("PUT", ruta, json=FICHA | {"medidas": "3 m de envergadura"})
    ultimo = beto("GET", "/auditoria")
    assert ultimo["total"] == 1
    assert ultimo["registros"][0] | {"id": 0, "fecha": ""} == {
        "id": 0,
        "fecha": "",
        "usuario": "beto",
        "entidad": "especie",
        "etiqueta": "Cóndor de los Andes (v1)",
        "accion": "editar",
        "campo": "medidas",
        "valor_anterior": "",
        "valor_nuevo": "3 m de envergadura",
    }
    assert {r["usuario"] for r in ana("GET", "/auditoria")["registros"]} == {"ana"}
    assert {r["usuario"] for r in sara("GET", "/auditoria")["registros"]} == {"ana", "beto"}


def test_papelera_y_purga(ana, visitante, publicada, db, monkeypatch):
    ruta, codigo = f"/fichas/{publicada['id']}", publicada["codigo"]
    cron = {"headers": {"Authorization": "Bearer cron"}}
    borradas = []
    monkeypatch.setattr(cloudinary, "borrar", lambda f: borradas.append(f) or True)

    ana("DELETE", ruta, 204)
    visitante("GET", f"/publico/fichas/{codigo}", 404)
    assert ana("GET", "/fichas?papelera=true")["total"] == 1
    assert visitante("GET", "/tareas/purgar", **cron) == {"borradas": 0, "pendientes": 0}
    ana("POST", f"{ruta}/restaurar")
    visitante("GET", f"/publico/fichas/{codigo}")

    ana("DELETE", ruta, 204)
    db.query(Especie).update({"eliminada_en": ahora() - timedelta(days=31)})
    db.commit()
    visitante("GET", "/tareas/purgar", 401)
    assert visitante("GET", "/tareas/purgar", **cron) == {"borradas": 1, "pendientes": 0}
    assert borradas == ["museo-biologia/uno"]
    assert db.query(Especie).count() == db.query(Imagen).count() == 0


def test_purga_espera_si_cloudinary_falla(ana, visitante, publicada, db, monkeypatch):
    monkeypatch.setattr(cloudinary, "borrar", lambda _: False)
    ana("DELETE", f"/fichas/{publicada['id']}", 204)
    db.query(Especie).update({"eliminada_en": ahora() - timedelta(days=31)})
    db.commit()
    cron = {"headers": {"Authorization": "Bearer cron"}}
    assert visitante("GET", "/tareas/purgar", **cron) == {"borradas": 0, "pendientes": 1}


def test_catalogo_busca_y_filtra(visitante, publicada):
    def total(**p):
        return visitante("GET", "/publico/fichas", params=p)["total"]

    assert total(buscar="vultur") == 1
    assert total(buscar="%") == 0
    assert total(categoria="Aves") == 1
    assert total(categoria="Mamíferos") == 0


def test_visitas_por_origen(ana, visitante, publicada):
    ruta = f"/publico/fichas/{publicada['codigo']}/visitas"
    for origen in ("qr", "qr", "web"):
        visitante("POST", ruta, 204, json={"origen": origen})
    visitante("POST", ruta, 422, json={"origen": "otro"})
    datos = ana("GET", "/estadisticas?dias=7")
    assert (datos["qr"], datos["web"], datos["total"]) == (2, 1, 3)
    assert datos["mas_vistas"][0]["total"] == 3
    assert len(datos["por_dia"]) == 7
    assert datos["por_dia"][-1]["qr"] == 2


def test_migraciones_al_dia():
    from alembic import command
    from alembic.config import Config

    command.check(Config("alembic.ini"))
