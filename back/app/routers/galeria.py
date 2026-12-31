"""Fotos de la página de inicio de sesión. Las administra el super admin."""

import uuid

from fastapi import APIRouter, HTTPException
from sqlalchemy import func, select, text

from app import cloudinary
from app.auditoria import registrar
from app.auth import SuperAdmin
from app.config import get_config
from app.db import DB
from app.models import Especie, EspecieVersion, Estado, FotoIngreso, Imagen, VersionImagen
from app.schemas import FotoIngresoNueva, FotoIngresoSalida, OrdenFotos

router = APIRouter(tags=["galería"])
MARCOS = 4
MAXIMO = 12
ETIQUETA = "Foto del inicio de sesión"


def _fotos(db: DB) -> list[FotoIngreso]:
    return list(db.scalars(select(FotoIngreso).order_by(FotoIngreso.posicion)))


@router.get("/publico/galeria")
def galeria_publica(db: DB) -> list[str]:
    """Las fotos elegidas. Si son menos de cuatro, completa con las de fichas publicadas."""
    urls = [f.url for f in _fotos(db)]
    if len(urls) >= MARCOS:
        return urls
    del_catalogo = db.scalars(
        select(Imagen.url)
        .join(VersionImagen, VersionImagen.imagen_id == Imagen.id)
        .join(EspecieVersion, EspecieVersion.id == VersionImagen.version_id)
        .join(Especie, Especie.id == EspecieVersion.especie_id)
        .where(
            VersionImagen.orden == 1,
            EspecieVersion.estado == Estado.PUBLICADA,
            Especie.eliminada_en.is_(None),
        )
        .order_by(EspecieVersion.modificada_en.desc())
        .limit(MARCOS - len(urls))
    )
    return urls + list(del_catalogo)


@router.get("/galeria")
def listar(db: DB, _: SuperAdmin) -> list[FotoIngresoSalida]:
    return [FotoIngresoSalida.model_validate(f) for f in _fotos(db)]


@router.post("/galeria/firma")
def firmar_subida(_: SuperAdmin) -> dict[str, object]:
    if not get_config().cloudinary_listo:
        raise HTTPException(503, "Falta configurar Cloudinary en el servidor")
    return cloudinary.permiso_de_subida()


@router.post("/galeria", status_code=201)
def agregar(datos: FotoIngresoNueva, db: DB, super_admin: SuperAdmin) -> list[FotoIngresoSalida]:
    if not cloudinary.es_nuestra(datos.public_id, datos.url):
        raise HTTPException(422, "La imagen no viene del Cloudinary del museo")
    # Una a la vez, para que dos subidas juntas no pasen del máximo ni repitan la posición
    db.execute(text("lock table fotos_ingreso in share row exclusive mode"))
    usada = select(Imagen.id).where(Imagen.public_id == datos.public_id)
    repetida = select(FotoIngreso.id).where(FotoIngreso.public_id == datos.public_id)
    if db.scalar(usada) or db.scalar(repetida):
        raise HTTPException(409, "Esa imagen ya está registrada")
    total, ultima = db.execute(select(func.count(), func.max(FotoIngreso.posicion))).one()
    if total >= MAXIMO:
        raise HTTPException(409, f"La galería admite hasta {MAXIMO} fotos: quita una primero")
    foto = FotoIngreso(posicion=(ultima or 0) + 1, public_id=datos.public_id, url=datos.url)
    db.add(foto)
    db.flush()
    registrar(db, super_admin, "galeria", foto.id, ETIQUETA, "imagen", {"foto": (None, datos.url)})
    db.commit()
    return listar(db, super_admin)


@router.put("/galeria/orden")
def ordenar(datos: OrdenFotos, db: DB, super_admin: SuperAdmin) -> list[FotoIngresoSalida]:
    fotos = {f.id: f for f in _fotos(db)}
    if len(datos.ids) != len(fotos) or set(datos.ids) != set(fotos):
        raise HTTPException(409, "La galería cambió. Recarga la página e intenta de nuevo")
    for posicion, foto_id in enumerate(datos.ids, start=1):
        fotos[foto_id].posicion = posicion
    db.commit()
    return listar(db, super_admin)


@router.delete("/galeria/{foto_id}")
def quitar(foto_id: uuid.UUID, db: DB, super_admin: SuperAdmin) -> list[FotoIngresoSalida]:
    foto = db.get(FotoIngreso, foto_id)
    if foto is None:
        raise HTTPException(404, "No se encontró la foto")
    public_id = foto.public_id
    registrar(db, super_admin, "galeria", foto.id, ETIQUETA, "imagen", {"foto": (foto.url, None)})
    db.delete(foto)
    db.commit()
    # Si Cloudinary falla solo queda un archivo sin usar; la foto ya no se muestra
    cloudinary.borrar(public_id)
    return listar(db, super_admin)
