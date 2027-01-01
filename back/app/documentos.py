"""Descargas de una ficha: PDF, imagen, Word y Excel.

Todas llevan el mismo encabezado (logos), los mismos datos, el QR y un pie con la fecha y la
versión. Para agregar un logo basta con guardarlo en `assets` con el nombre que aparece en LOGOS.
"""

import io
import re
import unicodedata
from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from pathlib import Path
from typing import Literal
from xml.sax.saxutils import escape
from zoneinfo import ZoneInfo

import httpx
import pypdfium2
import segno
from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt, RGBColor
from fastapi import HTTPException, Response
from openpyxl import Workbook
from openpyxl.drawing.image import Image as ImagenExcel
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from PIL import Image
from reportlab.lib import colors
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import cm
from reportlab.lib.utils import ImageReader
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import (
    BaseDocTemplate,
    Frame,
    PageTemplate,
    Paragraph,
    Spacer,
    Table,
    TableStyle,
)
from reportlab.platypus import Image as ImagenPdf

from app import qr, servicios
from app.models import EspecieVersion, Estado, ahora

Formato = Literal["pdf", "imagen", "word", "excel"]

ASSETS = Path(__file__).parent / "assets"
LOGOS = [p for n in ("escudo.png", "museo.png", "biologia.png") if (p := ASSETS / n).exists()]
INSTITUCION = "Universidad de Pamplona"
# En dos renglones, para que quepa junto a los logos
MUSEO_RENGLONES = ("Museo de Ciencias Naturales", "José Celestino Mutis")
MUSEO = " ".join(MUSEO_RENGLONES)
ROJO, AZUL, GRIS, TENUE = "99000A", "003366", "DADADA", "56616F"

for _estilo in ("Regular", "Bold", "Italic"):
    pdfmetrics.registerFont(TTFont(f"Montserrat-{_estilo}", ASSETS / f"Montserrat-{_estilo}.ttf"))


@dataclass
class Hoja:
    """Lo que muestra cualquiera de los formatos."""

    codigo: str
    version: int
    comun: str
    cientifico: str
    datos: list[tuple[str, str]]
    fotos: list[bytes]
    qr: bytes | None
    generada: str
    idioma: str = "es"

    @property
    def pie(self) -> str:
        if self.idioma == "en":
            return f"Record {self.codigo}, version {self.version}. Generated on {self.generada}."
        return f"Ficha {self.codigo}, versión {self.version}. Generada el {self.generada}."


def _foto(url: str) -> bytes:
    """Pide a Cloudinary una copia liviana en JPEG, que entienden los cuatro formatos."""
    url = url.replace("/image/upload/", "/image/upload/f_jpg,q_auto,c_limit,w_1200,h_1200/", 1)
    respuesta = httpx.get(url, timeout=12)
    respuesta.raise_for_status()
    return respuesta.content


ROTULOS_EN = {
    "Categoría": "Category",
    "Especie": "Species",
    "Clasificación": "Classification",
    "Medidas": "Measurements",
    "Estado de conservación": "Conservation status",
    "Área de distribución": "Range",
    "Autor": "Author",
    "Ubicación en el museo": "In the museum",
    "Número de catálogo": "Catalog number",
    "Fecha de colecta": "Collection date",
    "Lugar de colecta": "Collection locality",
    "Colector": "Collector",
    "En palabras sencillas": "In plain words",
}


def preparar(version: EspecieVersion, idioma: str = "es") -> Hoja:
    ingles = idioma == "en"
    especie = version.especie
    try:
        with ThreadPoolExecutor(3) as hilos:
            fotos = list(hilos.map(_foto, [i.imagen.url for i in version.imagenes]))
    except httpx.HTTPError as e:
        raise HTTPException(502, "No se pudieron cargar las fotos. Intenta de nuevo") from e

    # Sin versión publicada, el QR llevaría a una página que no existe
    codigo_qr = None
    if any(v.estado == Estado.PUBLICADA for v in especie.versiones):
        salida = io.BytesIO()
        segno.make(qr.direccion(especie.codigo), error="q", micro=False).save(
            salida, kind="png", scale=10, border=2
        )
        codigo_qr = salida.getvalue()

    datos = [
        ("En palabras sencillas", (ingles and version.resumen_sencillo_en) or ""),
        ("Categoría", version.categoria),
        ("Especie", version.especie_nombre),
        ("Clasificación", servicios.clasificacion(version, idioma)),
        ("Medidas", version.medidas),
        ("Estado de conservación", version.estado_conservacion),
        (
            "Área de distribución",
            (ingles and version.area_distribucion_en) or version.area_distribucion,
        ),
        ("Autor", version.autor),
        ("Ubicación en el museo", servicios.ubicacion(version, idioma)),
        ("Número de catálogo", version.numero_catalogo),
        ("Fecha de colecta", version.fecha_colecta),
        ("Lugar de colecta", servicios.lugar_publico(version)),
        ("Colector", version.colector),
    ]
    return Hoja(
        codigo=especie.codigo,
        version=version.numero,
        comun=(ingles and version.nombre_comun_en) or version.nombre_comun,
        cientifico=version.nombre_cientifico,
        datos=[(ROTULOS_EN[n] if ingles else n, v) for n, v in datos if v],
        idioma=idioma,
        fotos=fotos,
        qr=codigo_qr,
        generada=ahora().astimezone(ZoneInfo("America/Bogota")).strftime("%d/%m/%Y"),
    )


def _ajustar(imagen: bytes | Path, ancho: float, alto: float) -> tuple[float, float]:
    """Tamaño más grande que cabe sin deformar."""
    with Image.open(io.BytesIO(imagen) if isinstance(imagen, bytes) else imagen) as i:
        escala = min(ancho / i.width, alto / i.height)
        return i.width * escala, i.height * escala


def pdf(h: Hoja) -> bytes:
    ancho, alto = letter
    margen = 1.8 * cm
    util = ancho - 2 * margen

    def marco(lienzo, documento) -> None:
        lienzo.saveState()
        lienzo.setFillColor(colors.HexColor(f"#{ROJO}"))
        lienzo.rect(0, alto - 0.25 * cm, ancho, 0.25 * cm, stroke=0, fill=1)
        x, base = margen, alto - 2.35 * cm
        for logo in LOGOS:
            w, a = _ajustar(logo, 3.2 * cm, 1.7 * cm)
            lienzo.drawImage(ImageReader(logo), x, base, w, a, mask="auto")
            x += w + 0.5 * cm
        lienzo.setFillColor(colors.HexColor(f"#{AZUL}"))
        lienzo.setFont("Montserrat-Bold", 13)
        lienzo.drawRightString(ancho - margen, base + 1.3 * cm, MUSEO_RENGLONES[0])
        lienzo.drawRightString(ancho - margen, base + 0.75 * cm, MUSEO_RENGLONES[1])
        lienzo.setFont("Montserrat-Regular", 9)
        lienzo.drawRightString(ancho - margen, base + 0.25 * cm, INSTITUCION)
        lienzo.setStrokeColor(colors.HexColor(f"#{GRIS}"))
        lienzo.line(margen, base - 0.3 * cm, ancho - margen, base - 0.3 * cm)
        lienzo.line(margen, 1.6 * cm, ancho - margen, 1.6 * cm)
        lienzo.setFillColor(colors.HexColor(f"#{TENUE}"))
        lienzo.setFont("Montserrat-Regular", 8)
        lienzo.drawString(margen, 1.1 * cm, h.pie)
        lienzo.drawRightString(
            ancho - margen, 1.1 * cm, f"{'Page' if h.idioma == 'en' else 'Página'} {documento.page}"
        )
        lienzo.restoreState()

    def estilo(fuente: str, cuerpo: int, color: str = "1B2430") -> ParagraphStyle:
        return ParagraphStyle(
            f"{fuente}{cuerpo}{color}",
            fontName=f"Montserrat-{fuente}",
            fontSize=cuerpo,
            leading=cuerpo * 1.35,
            textColor=colors.HexColor(f"#{color}"),
            splitLongWords=True,
        )

    normal, rotulo = estilo("Regular", 11), estilo("Bold", 10, AZUL)
    titulo = [
        Paragraph(escape(h.comun), estilo("Bold", 22, AZUL)),
        Paragraph(escape(h.cientifico), estilo("Italic", 13, TENUE)),
    ]
    if h.qr:
        lado = 2.9 * cm
        codigo = ImagenPdf(io.BytesIO(h.qr), lado, lado)
        cabeza = Table([[titulo, codigo]], colWidths=[util - lado - 6, lado + 6])
        cabeza.setStyle(
            [("VALIGN", (0, 0), (-1, -1), "MIDDLE"), ("LEFTPADDING", (0, 0), (0, 0), 0)]
        )
        piezas: list = [cabeza]
    else:
        piezas = list(titulo)
    piezas.append(Spacer(1, 0.4 * cm))

    if h.fotos:
        principal, *otras = h.fotos
        w, a = _ajustar(principal, util, 8.5 * cm)
        piezas += [ImagenPdf(io.BytesIO(principal), w, a), Spacer(1, 0.25 * cm)]
        if otras:
            fila = [ImagenPdf(io.BytesIO(f), *_ajustar(f, util / 2 - 8, 4.2 * cm)) for f in otras]
            piezas += [Table([fila], hAlign="CENTER"), Spacer(1, 0.25 * cm)]

    # Un campo largo ocupa varias filas, para que pueda seguir en la página siguiente
    filas, lineas = [], []
    for nombre, valor in h.datos:
        partes = [p for p in valor.splitlines() if p.strip()] or [valor]
        for n, parte in enumerate(partes):
            filas.append(
                [Paragraph(nombre if n == 0 else "", rotulo), Paragraph(escape(parte), normal)]
            )
        lineas.append(("LINEBELOW", (0, len(filas) - 1), (-1, len(filas) - 1), 0.5, f"#{GRIS}"))
    tabla = Table(filas, colWidths=[4.8 * cm, util - 4.8 * cm], splitInRow=1)
    tabla.setStyle(
        TableStyle(
            [
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("LEFTPADDING", (0, 0), (0, -1), 0),
                ("TOPPADDING", (0, 0), (-1, -1), 5),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
                *[(c, i, f, g, colors.HexColor(color)) for c, i, f, g, color in lineas],
            ]
        )
    )
    piezas.append(tabla)

    salida = io.BytesIO()
    documento = BaseDocTemplate(
        salida,
        pagesize=letter,
        title=h.comun,
        author=f"{MUSEO}, {INSTITUCION}",
        lang="en" if h.idioma == "en" else "es-CO",
    )
    area = Frame(margen, 1.8 * cm, util, alto - 4.8 * cm, leftPadding=0, rightPadding=0)
    documento.addPageTemplates(PageTemplate(frames=[area], onPage=marco))
    documento.build(piezas)
    return salida.getvalue()


def imagen(h: Hoja) -> bytes:
    """Las páginas del PDF, una debajo de otra, en un solo JPEG."""
    documento = pypdfium2.PdfDocument(pdf(h))
    try:
        paginas = [p.render(scale=150 / 72).to_pil().convert("RGB") for p in documento]
    finally:
        documento.close()
    lienzo = Image.new("RGB", (paginas[0].width, sum(p.height for p in paginas)), "white")
    y = 0
    for pagina in paginas:
        lienzo.paste(pagina, (0, y))
        y += pagina.height
    salida = io.BytesIO()
    lienzo.save(salida, "JPEG", quality=88)
    return salida.getvalue()


def word(h: Hoja) -> bytes:
    documento = Document()
    documento.core_properties.title = h.comun
    documento.core_properties.author = f"{MUSEO}, {INSTITUCION}"
    seccion = documento.sections[0]
    seccion.page_width, seccion.page_height = Cm(21.59), Cm(27.94)
    seccion.left_margin = seccion.right_margin = Cm(2)
    base = documento.styles["Normal"]
    base.font.name, base.font.size = "Montserrat", Pt(11)

    def escribir(parrafo, texto: str, *, cuerpo=11, color="1B2430", **formato) -> None:
        tramo = parrafo.add_run(texto)
        tramo.font.size, tramo.font.color.rgb = Pt(cuerpo), RGBColor.from_string(color)
        for nombre, valor in formato.items():
            setattr(tramo, nombre, valor)

    encabezado = seccion.header.add_table(1, 2, Cm(17.59))
    izquierda, derecha = encabezado.rows[0].cells
    logos = izquierda.paragraphs[0].add_run()
    for logo in LOGOS:
        w, _ = _ajustar(logo, 3.2, 1.7)
        logos.add_picture(str(logo), width=Cm(w))
        logos.add_text("  ")
    derecha.paragraphs[0].alignment = WD_ALIGN_PARAGRAPH.RIGHT
    escribir(
        derecha.paragraphs[0], "\n".join((*MUSEO_RENGLONES, "")), cuerpo=13, color=AZUL, bold=True
    )
    escribir(derecha.paragraphs[0], INSTITUCION, cuerpo=9, color=AZUL)

    pie = seccion.footer.paragraphs[0]
    escribir(pie, f"{h.pie} Página ", cuerpo=8, color=TENUE)
    for tipo, texto in (("begin", None), (None, "PAGE"), ("separate", None), ("end", None)):
        nodo = OxmlElement("w:fldChar" if tipo else "w:instrText")
        if tipo:
            nodo.set(qn("w:fldCharType"), tipo)
        else:
            nodo.text = texto
        tramo = pie.add_run()
        tramo.font.size, tramo.font.color.rgb = Pt(8), RGBColor.from_string(TENUE)
        tramo._r.append(nodo)

    lado_qr = 3.2 if h.qr else 0
    cabeza = documento.add_table(1, 2)
    cabeza.autofit = False
    nombres, codigo = cabeza.rows[0].cells
    nombres.width, codigo.width = Cm(17.5 - lado_qr), Cm(lado_qr or 0.5)
    if h.qr:
        codigo.paragraphs[0].alignment = WD_ALIGN_PARAGRAPH.RIGHT
        codigo.paragraphs[0].add_run().add_picture(io.BytesIO(h.qr), width=Cm(2.8))
    titulo = nombres.paragraphs[0]
    titulo.style = "Heading 1"
    escribir(titulo, h.comun, cuerpo=22, color=AZUL, bold=True)
    for tramo in titulo.runs:
        tramo.font.name = "Montserrat"
    escribir(nombres.add_paragraph(), h.cientifico, cuerpo=13, color=TENUE, italic=True)

    if h.fotos:
        principal, *otras = h.fotos
        w, _ = _ajustar(principal, 17, 9)
        documento.add_picture(io.BytesIO(principal), width=Cm(w))
        if otras:
            tramo = documento.add_paragraph().add_run()
            for foto in otras:
                w, _ = _ajustar(foto, 8, 5)
                tramo.add_picture(io.BytesIO(foto), width=Cm(w))
                tramo.add_text("  ")

    tabla = documento.add_table(0, 2)
    tabla.style = "Table Grid"
    tabla.autofit = False
    tabla.columns[0].width, tabla.columns[1].width = Cm(5), Cm(12.5)
    for nombre, valor in h.datos:
        celdas = tabla.add_row().cells
        celdas[0].width, celdas[1].width = Cm(5), Cm(12.5)
        escribir(celdas[0].paragraphs[0], nombre, cuerpo=10, color=AZUL, bold=True)
        escribir(celdas[1].paragraphs[0], valor)
    salida = io.BytesIO()
    documento.save(salida)
    return salida.getvalue()


def excel(h: Hoja) -> bytes:
    libro = Workbook()
    hoja = libro.active
    hoja.title = "Ficha"
    hoja.sheet_view.showGridLines = False
    hoja.column_dimensions["A"].width, hoja.column_dimensions["B"].width = 28, 70
    borde = Border(bottom=Side("thin", color=GRIS))

    def poner(celda: str, valor: str, **estilo) -> None:
        c = hoja[celda]
        c.value = valor
        # Un texto que empiece por "=" es texto, no una fórmula que Excel deba ejecutar
        c.data_type = "s"
        c.font = Font(name="Montserrat", **estilo)
        c.alignment = Alignment(vertical="center", wrap_text=True)

    def dibujar(contenido: bytes | Path, celda: str, ancho: int, alto: int) -> None:
        origen = io.BytesIO(contenido) if isinstance(contenido, bytes) else contenido
        dibujo = ImagenExcel(origen)
        dibujo.width, dibujo.height = _ajustar(contenido, ancho, alto)
        hoja.add_image(dibujo, celda)

    hoja.row_dimensions[1].height = 62
    # Los logos adicionales van a la derecha, para no tapar el nombre
    for columna, logo in zip("ACD", LOGOS, strict=False):
        dibujar(logo, f"{columna}1", 150, 78)
        if columna != "A":
            hoja.column_dimensions[columna].width = 22
    poner("B1", "\n".join((*MUSEO_RENGLONES, INSTITUCION)), bold=True, size=13, color=AZUL)

    filas = [("Nombre común", h.comun), ("Nombre científico", h.cientifico), *h.datos]
    fila = 3
    for nombre, valor in filas:
        poner(f"A{fila}", nombre, bold=True, color="FFFFFF")
        hoja[f"A{fila}"].fill = PatternFill("solid", fgColor=AZUL)
        poner(f"B{fila}", valor, italic=nombre == "Nombre científico")
        hoja[f"B{fila}"].border = borde
        renglones = sum(len(p) // 62 + 1 for p in valor.split("\n"))
        hoja.row_dimensions[fila].height = min(409, max(22, renglones * 16))
        fila += 1
    poner(f"A{fila + 1}", h.pie, size=9, color=TENUE)
    hoja.merge_cells(f"A{fila + 1}:B{fila + 1}")
    fila += 3
    if h.qr:
        dibujar(h.qr, f"A{fila}", 150, 150)
    for n, foto in enumerate(h.fotos):
        dibujar(foto, f"B{fila + n * 16}", 480, 300)

    hoja.oddHeader.left.text = f"{MUSEO}, {INSTITUCION}"
    hoja.oddFooter.left.text = h.pie
    hoja.oddFooter.right.text = "Página &P de &N"
    hoja.page_setup.fitToWidth, hoja.page_setup.fitToHeight = 1, 0
    hoja.sheet_properties.pageSetUpPr.fitToPage = True
    salida = io.BytesIO()
    libro.save(salida)
    return salida.getvalue()


OFFICE = "application/vnd.openxmlformats-officedocument"
FORMATOS: dict[Formato, tuple[Callable[[Hoja], bytes], str, str]] = {
    "pdf": (pdf, "pdf", "application/pdf"),
    "imagen": (imagen, "jpg", "image/jpeg"),
    "word": (word, "docx", f"{OFFICE}.wordprocessingml.document"),
    "excel": (excel, "xlsx", f"{OFFICE}.spreadsheetml.sheet"),
}


def nombre_archivo(version: EspecieVersion, extension: str) -> str:
    plano = unicodedata.normalize("NFKD", version.nombre_comun).encode("ascii", "ignore").decode()
    nombre = re.sub(r"[^a-z0-9]+", "-", plano.lower()).strip("-") or "ficha"
    return f"{nombre}-v{version.numero}.{extension}"


def descargar(version: EspecieVersion, formato: Formato, idioma: str = "es") -> Response:
    crear, extension, tipo = FORMATOS[formato]
    nombre = nombre_archivo(version, extension)
    return Response(
        crear(preparar(version, idioma)),
        media_type=tipo,
        headers={"Content-Disposition": f'attachment; filename="{nombre}"'},
    )
