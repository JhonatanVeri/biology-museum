"""Carga de fichas desde un archivo de Excel, una por fila. Todas entran como borrador."""

import io
import unicodedata
import uuid
import zipfile
from datetime import date, datetime

from fastapi import HTTPException
from openpyxl import Workbook, load_workbook
from openpyxl.styles import Alignment, Font, PatternFill
from pydantic import ValidationError
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.auditoria import registrar
from app.models import Especie, EspecieVersion, Usuario
from app.schemas import ContenidoFicha, FilaImportada, ResultadoImportacion
from app.servicios import nuevo_codigo

MAX_FILAS = 1000
MAX_DESCOMPRIMIDO = 40 * 1024 * 1024
# Encabezado de la columna -> campo. Los que llevan * son obligatorios
COLUMNAS = {
    "Nombre común *": "nombre_comun",
    "Nombre científico *": "nombre_cientifico",
    "Categoría *": "categoria",
    "Especie *": "especie_nombre",
    "Reino": "reino",
    "Filo": "filo",
    "Clase": "clase",
    "Orden": "orden",
    "Familia": "familia",
    "Género": "genero",
    "Medidas": "medidas",
    "Estado de conservación": "estado_conservacion",
    "Área de distribución": "area_distribucion",
    "Autor": "autor",
    "Sala": "sala",
    "Vitrina": "vitrina",
    "Número de catálogo": "numero_catalogo",
    "Fecha de colecta": "fecha_colecta",
    "Lugar de colecta": "lugar_colecta",
    "Colector": "colector",
    "En palabras sencillas": "resumen_sencillo",
    "Nombre común en inglés": "nombre_comun_en",
    "En palabras sencillas (inglés)": "resumen_sencillo_en",
    "Área de distribución en inglés": "area_distribucion_en",
}
ROTULOS = {campo: rotulo.removesuffix(" *") for rotulo, campo in COLUMNAS.items()}


def _clave(texto: object) -> str:
    """Compara encabezados sin importar tildes, mayúsculas, asteriscos ni espacios."""
    plano = unicodedata.normalize("NFKD", str(texto or "")).encode("ascii", "ignore").decode()
    return " ".join(plano.lower().replace("*", " ").replace("_", " ").split())


def _nombre_unico(cientifico: str) -> str:
    return " ".join(cientifico.lower().split())


CAMPO_POR_CLAVE = {_clave(rotulo): campo for rotulo, campo in COLUMNAS.items()}


def plantilla() -> bytes:
    libro = Workbook()
    hoja = libro.active
    hoja.title = "Fichas"
    hoja.append(list(COLUMNAS))
    for celda in hoja[1]:
        celda.font = Font(bold=True, color="FFFFFF")
        obligatorio = str(celda.value).endswith("*")
        celda.fill = PatternFill("solid", fgColor="99000A" if obligatorio else "003366")
        celda.alignment = Alignment(vertical="center", wrap_text=True)
        hoja.column_dimensions[celda.column_letter].width = 24
    hoja.row_dimensions[1].height = 32
    hoja.freeze_panes = "A2"
    ayuda = libro.create_sheet("Instrucciones")
    ayuda.column_dimensions["A"].width = 90
    for linea in (
        "Escribe una especie por fila en la hoja Fichas. Las columnas rojas son obligatorias.",
        "Puedes cambiar el orden de las columnas, pero no sus nombres.",
        f"Cada archivo admite hasta {MAX_FILAS} especies.",
        "Las fichas entran como borrador: después se les agregan las fotos y se publican.",
        "Si una especie ya existe con el mismo nombre científico, esa fila se omite.",
    ):
        ayuda.append([linea])
    salida = io.BytesIO()
    libro.save(salida)
    return salida.getvalue()


def _texto(valor: object) -> str:
    if valor is None:
        return ""
    if isinstance(valor, float) and valor.is_integer():
        return str(int(valor))
    if isinstance(valor, datetime | date):
        return valor.strftime("%d/%m/%Y")
    return str(valor)


def _leer(archivo: bytes) -> list[tuple[int, dict[str, str]]]:
    """Filas con datos, junto a su número en Excel."""
    try:
        # Un .xlsx es un zip: uno pequeño puede ocupar gigas al abrirlo
        with zipfile.ZipFile(io.BytesIO(archivo)) as z:
            if sum(i.file_size for i in z.infolist()) > MAX_DESCOMPRIMIDO:
                raise HTTPException(413, "El archivo es demasiado grande")
        libro = load_workbook(io.BytesIO(archivo), read_only=True, data_only=True)
        hoja = libro["Fichas"] if "Fichas" in libro.sheetnames else libro.worksheets[0]
        filas = hoja.iter_rows(max_col=60, values_only=True)
        encabezado = next(filas, ())
        campos = {n: c for n, t in enumerate(encabezado) if (c := CAMPO_POR_CLAVE.get(_clave(t)))}
        faltan = [
            r.removesuffix(" *")
            for r, c in COLUMNAS.items()
            if r.endswith("*") and c not in campos.values()
        ]
        if faltan:
            raise HTTPException(422, f"Faltan columnas en la primera fila: {', '.join(faltan)}")
        resultado = []
        for numero, fila in enumerate(filas, start=2):
            datos = {c: _texto(fila[n]) for n, c in campos.items() if n < len(fila)}
            if not any(v.strip() for v in datos.values()):
                continue
            if len(resultado) == MAX_FILAS:
                raise HTTPException(422, f"El archivo tiene más de {MAX_FILAS} especies: divídelo")
            resultado.append((numero, datos))
        return resultado
    except HTTPException:
        raise
    except Exception as e:
        # openpyxl lanza errores muy distintos según cómo esté dañado el archivo
        raise HTTPException(422, "No se pudo leer. Debe ser un archivo de Excel (.xlsx)") from e


def _explicar(error: ValidationError) -> str:
    mensajes = []
    for e in error.errors():
        rotulo = ROTULOS[str(e["loc"][0])]
        if e["type"].endswith("too_long"):
            mensajes.append(f"{rotulo}: máximo {e['ctx']['max_length']} caracteres")
        elif e["type"] == "value_error":
            mensajes.append(f"{rotulo}: {e['ctx']['error']}")
        else:
            mensajes.append(f"{rotulo}: es obligatorio")
    return ". ".join(mensajes)


def importar(
    db: Session, usuario: Usuario, archivo: bytes, *, guardar: bool
) -> ResultadoImportacion:
    """Sin `guardar` solo revisa, para mostrar qué pasaría antes de cargar."""
    vistos = {
        _nombre_unico(n)
        for n in db.scalars(
            select(EspecieVersion.nombre_cientifico)
            .join(EspecieVersion.especie)
            .where(Especie.eliminada_en.is_(None))
            .distinct()
        )
    }
    listas: list[ContenidoFicha] = []
    problemas: list[FilaImportada] = []
    for numero, fila in _leer(archivo):
        nombre = fila.get("nombre_comun", "") or fila.get("nombre_cientifico", "")
        try:
            datos = ContenidoFicha.model_validate(fila)
        except ValidationError as e:
            problemas.append(FilaImportada(fila=numero, nombre=nombre, motivo=_explicar(e)))
            continue
        clave = _nombre_unico(datos.nombre_cientifico)
        if clave in vistos:
            motivo = "Ya existe una ficha con ese nombre científico"
            problemas.append(FilaImportada(fila=numero, nombre=nombre, motivo=motivo))
            continue
        vistos.add(clave)
        listas.append(datos)

    if guardar:
        for datos in listas:
            especie = Especie(id=uuid.uuid4(), codigo=nuevo_codigo())
            especie.versiones.append(
                EspecieVersion(
                    numero=1,
                    creada_por=usuario.id,
                    modificada_por=usuario.id,
                    **datos.model_dump(),
                )
            )
            db.add(especie)
            cambios = {c: (None, v) for c, v in datos.model_dump().items() if v}
            etiqueta = f"{datos.nombre_comun} (v1)"
            registrar(db, usuario, "especie", especie.id, etiqueta, "importar", cambios)
        db.commit()
    return ResultadoImportacion(
        listas=len(listas), ejemplos=[d.nombre_comun for d in listas[:5]], problemas=problemas
    )


def bloquear(db: Session) -> None:
    """Dos importaciones a la vez duplicarían especies: la segunda espera."""
    db.execute(select(func.pg_advisory_xact_lock(7001)))
