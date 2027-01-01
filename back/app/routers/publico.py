"""Catálogo abierto: solo muestra versiones publicadas de fichas que no están en la papelera."""

from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException, Query, Request, Response
from sqlalchemy import func, select
from sqlalchemy.orm import contains_eager, selectinload

from app import documentos, visitas
from app.db import DB
from app.models import Especie, EspecieVersion, Estado, VersionImagen, Visita
from app.schemas import FichaPublica, FichaResumen, PaginaPublica, VisitaNueva
from app.servicios import coincide, contenido, imagenes, lugar_publico

router = APIRouter(prefix="/publico", tags=["público"])

VISIBLE = (EspecieVersion.estado == Estado.PUBLICADA, Especie.eliminada_en.is_(None))


def _salida(v: EspecieVersion) -> FichaPublica:
    return FichaPublica(
        **contenido(v) | {"lugar_colecta": lugar_publico(v)},
        codigo=v.especie.codigo,
        version=v.numero,
        actualizada_en=v.modificada_en,
        imagenes=imagenes(v),
    )


def _resumen(v: EspecieVersion) -> FichaResumen:
    return FichaResumen(
        codigo=v.especie.codigo,
        nombre_comun=v.nombre_comun,
        nombre_comun_en=v.nombre_comun_en,
        nombre_cientifico=v.nombre_cientifico,
        categoria=v.categoria,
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
    pagina: Annotated[int, Query(ge=1, le=100_000)] = 1,
    por_pagina: Annotated[int, Query(ge=1, le=60)] = 24,
) -> PaginaPublica:
    filtros = [*VISIBLE]
    if buscar.strip():
        filtros.append(
            coincide(
                buscar,
                EspecieVersion.nombre_comun,
                EspecieVersion.nombre_cientifico,
                EspecieVersion.especie_nombre,
                EspecieVersion.nombre_comun_en,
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
    return PaginaPublica(total=total or 0, fichas=[_resumen(v) for v in versiones])


@router.get("/fichas/{codigo}")
def detalle(codigo: str, db: DB) -> FichaPublica:
    return _salida(_buscar(db, codigo))


@router.get("/fichas/{codigo}/descargas/{formato}")
def descargar(
    codigo: str,
    formato: Literal["pdf", "imagen"],
    peticion: Request,
    db: DB,
    idioma: Literal["es", "en"] = "es",
) -> Response:
    version = _buscar(db, codigo)
    if not visitas.anotar_descarga(db, visitas.huella(peticion)):
        raise HTTPException(429, "Hay demasiadas descargas seguidas. Intenta en un rato")
    respuesta = documentos.descargar(version, formato, idioma)
    # La red de Vercel la reutiliza: la dirección que pide el sitio cambia con cada edición
    respuesta.headers["Cache-Control"] = "public, max-age=0, s-maxage=600"
    return respuesta


@router.post("/fichas/{codigo}/visitas", status_code=204)
def registrar_visita(codigo: str, visita: VisitaNueva, peticion: Request, db: DB) -> None:
    especie_id = db.scalar(
        select(Especie.id).join(Especie.versiones).where(*VISIBLE, Especie.codigo == codigo)
    )
    if especie_id is None:
        raise HTTPException(404, "Esta ficha no existe o no está publicada")
    visitante = visitas.huella(peticion)
    # Pasado el límite se responde igual: quien infla el conteo no se entera
    if visitas.cabe(db, visitante, especie_id):
        db.add(Visita(especie_id=especie_id, origen=visita.origen, visitante=visitante))
        db.commit()
