"""Catálogo abierto: solo muestra versiones publicadas de fichas que no están en la papelera."""

from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException, Query, Response
from sqlalchemy import func, or_, select
from sqlalchemy.orm import contains_eager, selectinload

from app import documentos
from app.db import DB
from app.models import Especie, EspecieVersion, Estado, VersionImagen, Visita
from app.schemas import FichaPublica, PaginaPublica, VisitaNueva
from app.servicios import contenido, escapar_like, imagenes

router = APIRouter(prefix="/publico", tags=["público"])

VISIBLE = (EspecieVersion.estado == Estado.PUBLICADA, Especie.eliminada_en.is_(None))


def _salida(v: EspecieVersion) -> FichaPublica:
    return FichaPublica(
        **contenido(v),
        codigo=v.especie.codigo,
        version=v.numero,
        actualizada_en=v.modificada_en,
        imagenes=imagenes(v),
    )


def _consulta():
    return (
        select(EspecieVersion)
        .join(EspecieVersion.especie)
        .options(
            contains_eager(EspecieVersion.especie),
            selectinload(EspecieVersion.imagenes).joinedload(VersionImagen.imagen),
        )
    )


def _buscar(db: DB, codigo: str) -> EspecieVersion:
    version = db.scalar(_consulta().where(*VISIBLE, Especie.codigo == codigo))
    if version is None:
        raise HTTPException(404, "Esta ficha no existe o no está publicada")
    return version


@router.get("/categorias")
def categorias(db: DB) -> list[str]:
    consulta = select(EspecieVersion.categoria).join(EspecieVersion.especie).where(*VISIBLE)
    return list(db.scalars(consulta.distinct().order_by(EspecieVersion.categoria)))


@router.get("/fichas")
def listar(
    db: DB,
    buscar: Annotated[str, Query(max_length=100)] = "",
    categoria: Annotated[str, Query(max_length=80)] = "",
    pagina: Annotated[int, Query(ge=1)] = 1,
    por_pagina: Annotated[int, Query(ge=1, le=60)] = 24,
) -> PaginaPublica:
    filtros = [*VISIBLE]
    if buscar.strip():
        patron = f"%{escapar_like(buscar.strip())}%"
        filtros.append(
            or_(
                EspecieVersion.nombre_comun.ilike(patron, escape="\\"),
                EspecieVersion.nombre_cientifico.ilike(patron, escape="\\"),
                EspecieVersion.especie_nombre.ilike(patron, escape="\\"),
            )
        )
    if categoria:
        filtros.append(EspecieVersion.categoria == categoria)
    total = db.scalar(
        select(func.count())
        .select_from(EspecieVersion)
        .join(EspecieVersion.especie)
        .where(*filtros)
    )
    versiones = db.scalars(
        _consulta()
        .where(*filtros)
        .order_by(EspecieVersion.nombre_comun, EspecieVersion.id)
        .offset((pagina - 1) * por_pagina)
        .limit(por_pagina)
    )
    return PaginaPublica(total=total or 0, fichas=[_salida(v) for v in versiones])


@router.get("/fichas/{codigo}")
def detalle(codigo: str, db: DB) -> FichaPublica:
    return _salida(_buscar(db, codigo))


@router.get("/fichas/{codigo}/descargas/{formato}")
def descargar(codigo: str, formato: Literal["pdf", "imagen"], db: DB) -> Response:
    return documentos.descargar(_buscar(db, codigo), formato)


@router.post("/fichas/{codigo}/visitas", status_code=204)
def registrar_visita(codigo: str, visita: VisitaNueva, db: DB) -> None:
    especie_id = db.scalar(
        select(Especie.id).join(Especie.versiones).where(*VISIBLE, Especie.codigo == codigo)
    )
    if especie_id is None:
        raise HTTPException(404, "Esta ficha no existe o no está publicada")
    db.add(Visita(especie_id=especie_id, origen=visita.origen))
    db.commit()
