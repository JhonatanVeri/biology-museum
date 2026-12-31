import io
import time

from openpyxl import Workbook, load_workbook

from app import importacion


def excel(*filas, encabezado=None):
    libro = Workbook()
    columnas = ["Nombre común", "NOMBRE CIENTIFICO", "Categoría *", "especie", "Medidas", "Otra"]
    libro.active.append(encabezado or columnas)
    for f in filas:
        libro.active.append(f)
    salida = io.BytesIO()
    libro.save(salida)
    return salida.getvalue()


def enviar(cliente, contenido, esperado=200, guardar=False):
    ruta = f"/fichas/importacion?guardar={str(guardar).lower()}"
    return cliente("POST", ruta, esperado, files={"archivo": ("f.xlsx", contenido)})


CONDOR = ["Cóndor", "Vultur gryphus", "Aves", "gryphus", 3.0, "x"]


def test_revisa_y_luego_carga_como_borrador(ana, visitante):
    archivo = excel(
        CONDOR,
        [None] * 6,
        ["Oso", "", "Mamíferos", "ornatus", None, None],
        ["Otro cóndor", " vultur  GRYPHUS ", "Aves", "gryphus", None, None],
        ["Rana", "R" * 161, "Anfibios", "r", None, None],
    )
    revision = enviar(ana, archivo)
    assert (revision["listas"], revision["ejemplos"]) == (1, ["Cóndor"])
    assert [(p["fila"], p["motivo"]) for p in revision["problemas"]] == [
        (4, "Nombre científico: es obligatorio"),
        (5, "Ya existe una ficha con ese nombre científico"),
        (6, "Nombre científico: máximo 160 caracteres"),
    ]
    assert ana("GET", "/fichas")["total"] == 0

    assert enviar(ana, archivo, guardar=True)["listas"] == 1
    (ficha,) = ana("GET", "/fichas")["fichas"]
    assert (ficha["versiones"][0]["estado"], ficha["versiones"][0]["medidas"]) == ("borrador", "3")
    assert visitante("GET", "/publico/fichas")["total"] == 0
    assert ana("GET", "/auditoria")["registros"][0]["accion"] == "importar"
    # Volver a subir el mismo archivo no duplica
    assert enviar(ana, archivo, guardar=True)["listas"] == 0


def test_la_plantilla_se_puede_importar(ana):
    r = ana.pedir("GET", "/fichas/plantilla")
    libro = load_workbook(io.BytesIO(r.content))
    libro["Fichas"].append(["Oso", "Tremarctos ornatus", "Mamíferos", "ornatus", "Animalia"])
    salida = io.BytesIO()
    libro.save(salida)
    assert enviar(ana, salida.getvalue(), guardar=True)["listas"] == 1
    assert ana("GET", "/fichas")["fichas"][0]["versiones"][0]["reino"] == "Animalia"


def test_archivos_que_no_sirven(cuentas, monkeypatch):
    ana = cuentas["ana"]
    enviar(ana, b"no es excel", 422)
    r = enviar(ana, excel(encabezado=["Nombre común", "Categoría"]), 422)
    assert r["detail"].endswith("Nombre científico, Especie")
    enviar(ana, b"x" * (4 * 1024 * 1024 + 1), 413)
    monkeypatch.setattr(importacion, "MAX_DESCOMPRIMIDO", 100)
    enviar(ana, excel(CONDOR), 413)
    enviar(cuentas["sara"], excel(CONDOR), 403)


def test_mil_especies(ana):
    filas = [[f"Especie {n}", f"Genus species{n}", "Aves", "s", "", ""] for n in range(1000)]
    inicio = time.perf_counter()
    assert enviar(ana, excel(*filas), guardar=True)["listas"] == 1000
    assert time.perf_counter() - inicio < 10
    enviar(ana, excel(*filas, CONDOR), 422)
