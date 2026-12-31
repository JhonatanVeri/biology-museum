import io

import httpx
import pypdfium2
import pytest
from docx import Document
from openpyxl import load_workbook
from PIL import Image

from app import documentos
from tests.conftest import FICHA, foto


@pytest.fixture(autouse=True)
def fotos(monkeypatch):
    salida = io.BytesIO()
    Image.new("RGB", (900, 600), "#8fa58c").save(salida, "JPEG")
    monkeypatch.setattr(documentos, "_foto", lambda _: salida.getvalue())


def texto_pdf(contenido: bytes) -> list[str]:
    return [p.get_textpage().get_text_range() for p in pypdfium2.PdfDocument(contenido)]


def test_pdf_e_imagen_del_visitante(visitante, publicada):
    ruta = f"/publico/fichas/{publicada['codigo']}/descargas"
    r = visitante.pedir("GET", f"{ruta}/pdf")
    assert r.headers["content-disposition"] == 'attachment; filename="condor-de-los-andes-v1.pdf"'
    (pagina,) = texto_pdf(r.content)
    for esperado in ("Cóndor de los Andes", "Vultur gryphus", "José Celestino Mutis", "versión 1"):
        assert esperado in pagina
    imagen = Image.open(io.BytesIO(visitante.pedir("GET", f"{ruta}/imagen").content))
    assert imagen.format == "JPEG"
    visitante("GET", f"{ruta}/word", 422)


def test_no_publicada_no_se_descarga(ana, visitante, publicada):
    ana("POST", f"/fichas/{publicada['id']}/versiones/1/privada")
    visitante("GET", f"/publico/fichas/{publicada['codigo']}/descargas/pdf", 404)


def test_word_y_excel_del_admin(cuentas, publicada):
    ana, ruta = cuentas["ana"], f"/fichas/{publicada['id']}/versiones/1"
    ana("PUT", f"{ruta}/imagenes", json=foto("dos", 2))
    ana("PUT", ruta, json=FICHA | {"medidas": "=1+1", "autor": "Ana <b>& Beto\x0b"})
    word = Document(io.BytesIO(ana.pedir("GET", f"{ruta}/descargas/word").content))
    celdas = [[c.text for c in f.cells] for f in word.tables[1].rows]
    assert ["Autor", "Ana <b>& Beto"] in celdas
    assert len(word.inline_shapes) == 3  # dos fotos y el QR
    hoja = load_workbook(io.BytesIO(ana.pedir("GET", f"{ruta}/descargas/excel").content)).active
    medidas = next(f[1] for f in hoja.iter_rows(max_col=2) if f[0].value == "Medidas")
    assert (medidas.value, medidas.data_type) == ("=1+1", "s")
    assert "Ana <b>& Beto" in texto_pdf(ana.pedir("GET", f"{ruta}/descargas/pdf").content)[0]
    cuentas["sara"]("GET", f"{ruta}/descargas/pdf", 403)


def test_texto_largo_sigue_en_otra_pagina(ana, publicada):
    ruta = f"/fichas/{publicada['id']}/versiones/1"
    largo = "distribución " * 370 + "final"
    ana("PUT", ruta, json=FICHA | {"area_distribucion": largo, "medidas": "a\n" * 150})
    paginas = texto_pdf(ana.pedir("GET", f"{ruta}/descargas/pdf").content)
    assert len(paginas) > 1
    assert "final" in "".join(paginas)
    assert all("José Celestino Mutis" in p for p in paginas)
    for formato in ("imagen", "word", "excel"):
        ana.pedir("GET", f"{ruta}/descargas/{formato}")


def test_borrador_sin_fotos(ana):
    ficha = ana("POST", "/fichas", 201, json=FICHA)
    for formato in ("pdf", "imagen", "word", "excel"):
        ana.pedir("GET", f"/fichas/{ficha['id']}/versiones/1/descargas/{formato}")


def test_avisa_si_cloudinary_no_responde(visitante, publicada, monkeypatch):
    def falla(_):
        raise httpx.ConnectError("sin red")

    monkeypatch.setattr(documentos, "_foto", falla)
    visitante("GET", f"/publico/fichas/{publicada['codigo']}/descargas/pdf", 502)
