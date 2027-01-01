"""Gestión de fichas. Solo admins: el super admin no toca el contenido."""

import uuid
from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException, Query, Response, UploadFile
from sqlalchemy import func, select
from sqlalchemy.orm import selectinload

from app import cloudinary, darwin_core, documentos, importacion, qr, servicios
from app.auth import Admin
from app.config import get_config
from app.db import DB
from app.models import Especie, EspecieVersion, Estado, VersionImagen
from app.schemas import (
    ContenidoFicha,
    EtiquetaQR,
    FichaAdmin,
    ImagenNueva,
    PaginaAdmin,
    ResultadoImportacion,
    VersionSalida,
)

router = APIRouter(prefix="/fichas", tags=["fichas"])

# Vercel no recibe peticiones de más de 4,5 MB
MAX_EXCEL = 4 * 1024 * 1024

CARGA = (
    selectinload(Especie.versiones)
    .selectinload(EspecieVersion.imagenes)
    .joinedload(VersionImagen.imagen)
)


def _salida(e: Especie) -> FichaAdmin:
    return FichaAdmin(
        id=e.id,
        codigo=e.codigo,
        eliminada_en=e.eliminada_en,
        versiones=[
            VersionSalida(
                **servicios.contenido(v),
                huella=servicios.huella(servicios.contenido(v)),
                numero=v.numero,
                estado=v.estado,
                creada_en=v.creada_en,
                modificada_en=v.modificada_en,
                imagenes=servicios.imagenes(v),
            )
            for v in e.versiones
        ],
    )


def _guardar(db: DB, especie_id: uuid.UUID) -> FichaAdmin:
    db.commit()
    db.expire_all()
    return _salida(db.scalars(select(Especie).where(Especie.id == especie_id).options(CARGA)).one())


def _leer(db: DB, especie_id: uuid.UUID) -> Especie:
    especie = db.scalar(select(Especie).where(Especie.id == especie_id).options(CARGA))
    if especie is None:
        raise HTTPException(404, "No se encontró la ficha")
    return especie


@router.get("")
def listar(
    db: DB,
    _: Admin,
    buscar: Annotated[str, Query(max_length=100)] = "",
    estado: Estado | None = None,
    papelera: bool = False,
    pagina: Annotated[int, Query(ge=1, le=100_000)] = 1,
    por_pagina: Annotated[int, Query(ge=1, le=100)] = 20,
) -> PaginaAdmin:
    filtros = [Especie.eliminada_en.is_not(None) if papelera else Especie.eliminada_en.is_(None)]
    if buscar.strip():
        columnas = (EspecieVersion.nombre_comun, EspecieVersion.nombre_cientifico)
        filtros.append(Especie.versiones.any(servicios.coincide(buscar, *columnas)))
    if estado:
        filtros.append(Especie.versiones.any(EspecieVersion.estado == estado))
    total = db.scalar(select(func.count()).select_from(Especie).where(*filtros))
    especies = db.scalars(
        select(Especie)
        .where(*filtros)
        .options(CARGA)
        .order_by(Especie.creada_en.desc(), Especie.id)
        .offset((pagina - 1) * por_pagina)
        .limit(por_pagina)
    )
    return PaginaAdmin(total=total or 0, fichas=[_salida(e) for e in especies])


@router.post("", status_code=201)
def crear(datos: ContenidoFicha, db: DB, admin: Admin) -> FichaAdmin:
    return _guardar(db, servicios.crear(db, admin, datos).id)


@router.post("/imagenes/firma")
def firmar_subida(_: Admin) -> dict[str, object]:
    if not get_config().cloudinary_listo:
        raise HTTPException(503, "Falta configurar Cloudinary en el servidor")
    return cloudinary.permiso_de_subida()


@router.get("/etiquetas")
def etiquetas(
    db: DB, _: Admin, codigo: Annotated[str, Query(max_length=12)] = ""
) -> list[EtiquetaQR]:
    """QR de las fichas publicadas: un código impreso debe llevar a una página que exista."""
    consulta = (
        select(Especie.codigo, EspecieVersion.nombre_comun, EspecieVersion.nombre_cientifico)
        .join(Especie.versiones)
        .where(EspecieVersion.estado == Estado.PUBLICADA, Especie.eliminada_en.is_(None))
        .order_by(EspecieVersion.nombre_comun, Especie.codigo)
    )
    if codigo:
        consulta = consulta.where(Especie.codigo == codigo)
    return [
        EtiquetaQR(
            codigo=c,
            nombre_comun=comun,
            nombre_cientifico=cientifico,
            direccion=(enlace := qr.direccion(c)),
            svg=qr.svg(enlace),
        )
        for c, comun, cientifico in db.execute(consulta)
    ]


@router.get("/plantilla")
def plantilla(_: Admin) -> Response:
    return Response(
        importacion.plantilla(),
        media_type=documentos.FORMATOS["excel"][2],
        headers={"Content-Disposition": 'attachment; filename="plantilla-fichas.xlsx"'},
    )


@router.post("/importacion")
def importar(
    archivo: UploadFile, db: DB, admin: Admin, guardar: bool = False
) -> ResultadoImportacion:
    contenido = archivo.file.read(MAX_EXCEL + 1)
    if len(contenido) > MAX_EXCEL:
        raise HTTPException(413, "El archivo pesa más de 4 MB")
    if guardar:
        importacion.bloquear(db)
    return importacion.importar(db, admin, contenido, guardar=guardar)


@router.get("/darwin-core")
def exportar_darwin_core(db: DB, _: Admin) -> Response:
    return Response(
        darwin_core.csv_de_taxones(db),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": 'attachment; filename="taxones-darwin-core.csv"'},
    )


@router.get("/{especie_id}")
def detalle(especie_id: uuid.UUID, db: DB, _: Admin) -> FichaAdmin:
    return _salida(_leer(db, especie_id))


@router.get("/{especie_id}/versiones/{numero}/descargas/{formato}")
def descargar(
    especie_id: uuid.UUID, numero: int, formato: documentos.Formato, db: DB, _: Admin
) -> Response:
    version = servicios.buscar_version(_leer(db, especie_id), numero)
    return documentos.descargar(version, formato)


@router.delete("/{especie_id}", status_code=204)
def eliminar(especie_id: uuid.UUID, db: DB, admin: Admin) -> None:
    servicios.eliminar(db, admin, servicios.buscar_especie(db, especie_id))
    db.commit()


@router.post("/{especie_id}/restaurar")
def restaurar(especie_id: uuid.UUID, db: DB, admin: Admin) -> FichaAdmin:
    servicios.restaurar(db, admin, servicios.buscar_especie(db, especie_id, eliminada=True))
    return _guardar(db, especie_id)


@router.post("/{especie_id}/versiones", status_code=201)
def nueva_version(especie_id: uuid.UUID, db: DB, admin: Admin) -> FichaAdmin:
    servicios.nueva_version(db, admin, servicios.buscar_especie(db, especie_id))
    return _guardar(db, especie_id)


@router.put("/{especie_id}/versiones/{numero}")
def editar(
    especie_id: uuid.UUID,
    numero: int,
    datos: ContenidoFicha,
    db: DB,
    admin: Admin,
    base: str | None = None,
) -> FichaAdmin:
    """`base` es la huella de la versión que se abrió: si ya no coincide, no se pisa."""
    especie = servicios.buscar_especie(db, especie_id)
    servicios.editar(db, admin, especie, numero, datos, base)
    return _guardar(db, especie_id)


@router.post("/{especie_id}/versiones/{numero}/{estado}")
def cambiar_estado(
    especie_id: uuid.UUID,
    numero: int,
    estado: Literal["publicada", "privada"],
    db: DB,
    admin: Admin,
) -> FichaAdmin:
    especie = servicios.buscar_especie(db, especie_id)
    servicios.cambiar_estado(db, admin, especie, numero, Estado(estado))
    return _guardar(db, especie_id)


@router.put("/{especie_id}/versiones/{numero}/imagenes")
def poner_imagen(
    especie_id: uuid.UUID, numero: int, datos: ImagenNueva, db: DB, admin: Admin
) -> FichaAdmin:
    servicios.poner_imagen(db, admin, servicios.buscar_especie(db, especie_id), numero, datos)
    return _guardar(db, especie_id)


@router.delete("/{especie_id}/versiones/{numero}/imagenes/{orden}")
def quitar_imagen(
    especie_id: uuid.UUID, numero: int, orden: int, db: DB, admin: Admin
) -> FichaAdmin:
    servicios.quitar_imagen(db, admin, servicios.buscar_especie(db, especie_id), numero, orden)
    return _guardar(db, especie_id)
