"""Recorridos por el museo. Los arman los admins y los visitantes los siguen sin cuenta."""

import uuid

from fastapi import APIRouter, HTTPException, Request
from sqlalchemy import select
from sqlalchemy.orm import selectinload

from app import qr, visitas
from app.auditoria import registrar
from app.auth import Admin
from app.db import DB
from app.models import (
    Especie,
    EspecieVersion,
    Estado,
    EventoRecorrido,
    Parada,
    Recorrido,
    VersionImagen,
)
from app.schemas import (
    EventoNuevo,
    ParadaAdmin,
    ParadaPublica,
    Pregunta,
    RecorridoAdmin,
    RecorridoNuevo,
    RecorridoPublico,
    RecorridoResumen,
)
from app.servicios import exigir_sin_cambios, huella, nuevo_codigo

router = APIRouter(tags=["recorridos"])

CONSULTA = select(Recorrido).options(
    selectinload(Recorrido.paradas)
    .joinedload(Parada.especie)
    .selectinload(Especie.versiones)
    .selectinload(EspecieVersion.imagenes)
    .joinedload(VersionImagen.imagen)
)


# El público solo necesita la versión publicada, no todo el historial
CONSULTA_PUBLICA = select(Recorrido).options(
    selectinload(Recorrido.paradas)
    .joinedload(Parada.especie)
    .selectinload(Especie.versiones.and_(EspecieVersion.estado == Estado.PUBLICADA))
    .selectinload(EspecieVersion.imagenes)
    .joinedload(VersionImagen.imagen)
)


def _publicada(parada: Parada) -> EspecieVersion | None:
    if parada.especie.eliminada_en is not None:
        return None
    return next((v for v in parada.especie.versiones if v.estado == Estado.PUBLICADA), None)


def _pregunta(parada: Parada) -> dict[str, object]:
    return {campo: getattr(parada, campo) for campo in Pregunta.model_fields}


def _imagen(version: EspecieVersion) -> str | None:
    return version.imagenes[0].imagen.url if version.imagenes else None


def _publico(recorrido: Recorrido) -> RecorridoPublico:
    """Omite las paradas cuya ficha ya no está publicada."""
    return RecorridoPublico(
        codigo=recorrido.codigo,
        nombre=recorrido.nombre,
        descripcion=recorrido.descripcion,
        nombre_en=recorrido.nombre_en,
        descripcion_en=recorrido.descripcion_en,
        paradas=[
            ParadaPublica(
                **_pregunta(p),
                codigo=p.especie.codigo,
                nombre_comun=v.nombre_comun,
                nombre_cientifico=v.nombre_cientifico,
                imagen=_imagen(v),
                nombre_comun_en=v.nombre_comun_en,
                sala=v.sala,
                vitrina=v.vitrina,
            )
            for p in recorrido.paradas
            if (v := _publicada(p))
        ],
    )


@router.get("/publico/recorridos")
def listar_publicos(db: DB) -> list[RecorridoResumen]:
    recorridos = db.scalars(CONSULTA_PUBLICA.where(Recorrido.publicado).order_by(Recorrido.nombre))
    return [
        RecorridoResumen(
            codigo=r.codigo,
            nombre=r.nombre,
            descripcion=r.descripcion,
            nombre_en=r.nombre_en,
            descripcion_en=r.descripcion_en,
            paradas=len(r.paradas),
            imagen=next((p.imagen for p in r.paradas if p.imagen), None),
        )
        for r in map(_publico, recorridos)
        if r.paradas
    ]


def _buscar_publico(db: DB, codigo: str) -> Recorrido:
    recorrido = db.scalar(CONSULTA_PUBLICA.where(Recorrido.publicado, Recorrido.codigo == codigo))
    if recorrido is None:
        raise HTTPException(404, "Este recorrido no existe o no está publicado")
    return recorrido


@router.get("/publico/recorridos/{codigo}")
def detalle_publico(codigo: str, db: DB) -> RecorridoPublico:
    recorrido = _publico(_buscar_publico(db, codigo))
    if not recorrido.paradas:
        raise HTTPException(404, "Este recorrido no tiene paradas disponibles")
    return recorrido


@router.post("/publico/recorridos/{codigo}/eventos", status_code=204)
def registrar_evento(codigo: str, evento: EventoNuevo, peticion: Request, db: DB) -> None:
    recorrido_id = db.scalar(
        select(Recorrido.id).where(Recorrido.publicado, Recorrido.codigo == codigo)
    )
    if recorrido_id is None:
        raise HTTPException(404, "Este recorrido no existe o no está publicado")
    visitante = visitas.huella(peticion)
    # Como en las visitas: pasado el límite se responde igual
    if visitas.cabe_evento(db, visitante, recorrido_id):
        db.add(
            EventoRecorrido(recorrido_id=recorrido_id, termino=evento.termino, visitante=visitante)
        )
        db.commit()


def _editable(r: Recorrido) -> dict[str, object]:
    """Lo que un admin puede cambiar de un recorrido."""
    return {
        "nombre": r.nombre,
        "descripcion": r.descripcion,
        "nombre_en": r.nombre_en,
        "descripcion_en": r.descripcion_en,
        "publicado": r.publicado,
        "paradas": [(p.especie_id, _pregunta(p)) for p in r.paradas],
    }


def _admin(r: Recorrido) -> RecorridoAdmin:
    enlace = qr.direccion_recorrido(r.codigo)
    paradas = []
    for p in r.paradas:
        publicada = _publicada(p)
        version = publicada or p.especie.versiones[0]
        paradas.append(
            ParadaAdmin(
                **_pregunta(p),
                especie_id=p.especie_id,
                nombre_comun=version.nombre_comun,
                visible=publicada is not None,
            )
        )
    return RecorridoAdmin(
        id=r.id,
        codigo=r.codigo,
        nombre=r.nombre,
        descripcion=r.descripcion,
        nombre_en=r.nombre_en,
        descripcion_en=r.descripcion_en,
        publicado=r.publicado,
        huella=huella(_editable(r)),
        direccion=enlace,
        svg=qr.svg(enlace),
        paradas=paradas,
    )


def _leer(db: DB, recorrido_id: uuid.UUID) -> Recorrido:
    recorrido = db.scalar(CONSULTA.where(Recorrido.id == recorrido_id))
    if recorrido is None:
        raise HTTPException(404, "No se encontró el recorrido")
    return recorrido


@router.get("/recorridos")
def listar(db: DB, _: Admin) -> list[RecorridoAdmin]:
    return [_admin(r) for r in db.scalars(CONSULTA.order_by(Recorrido.nombre))]


@router.get("/recorridos/{recorrido_id}")
def detalle(recorrido_id: uuid.UUID, db: DB, _: Admin) -> RecorridoAdmin:
    return _admin(_leer(db, recorrido_id))


def _resumir(paradas: list, nombres: dict[uuid.UUID, str]) -> str:
    """Lo que guarda la auditoría: cada parada con su pregunta y sus opciones."""
    lineas = []
    for n, p in enumerate(paradas, start=1):
        linea = f"{n}. {nombres.get(p.especie_id, p.especie_id)}"
        if p.pregunta:
            opciones = [f"[{o}]" if i == p.correcta else o for i, o in enumerate(p.opciones)]
            linea += f": {p.pregunta} ({' / '.join(opciones)}) {p.explicacion}".rstrip()
            if p.pregunta_en:
                linea += f" | {p.pregunta_en} ({' / '.join(p.opciones_en)}) {p.explicacion_en}"
        lineas.append(linea)
    return "\n".join(lineas) or "Sin paradas"


def _aplicar(db: DB, recorrido: Recorrido, datos: RecorridoNuevo) -> dict[str, tuple]:
    if datos.publicado and not datos.paradas:
        raise HTTPException(409, "Agrega al menos una parada antes de publicar")
    ids = [p.especie_id for p in datos.paradas]
    if len(set(ids)) != len(ids):
        raise HTTPException(409, "Una especie no puede estar dos veces en el recorrido")
    existentes = set(db.scalars(select(Especie.id).where(Especie.id.in_(ids))))
    if existentes != set(ids):
        raise HTTPException(409, "Una de las fichas ya no existe. Recarga la página")

    cambios = {}
    for campo in ("nombre", "descripcion", "nombre_en", "descripcion_en", "publicado"):
        antes, nuevo = getattr(recorrido, campo), getattr(datos, campo)
        if antes != nuevo:
            cambios[campo] = (antes, nuevo)
            setattr(recorrido, campo, nuevo)
    anteriores = [(p.especie_id, _pregunta(p)) for p in recorrido.paradas]
    nuevas = [(p.especie_id, p.model_dump(exclude={"especie_id"})) for p in datos.paradas]
    if anteriores != nuevas:
        usadas = {p.especie_id for p in recorrido.paradas} | set(ids)
        nombres = dict(
            db.execute(
                select(EspecieVersion.especie_id, EspecieVersion.nombre_comun)
                .where(EspecieVersion.especie_id.in_(usadas))
                .order_by(EspecieVersion.numero)
            ).all()
        )
        cambios["paradas"] = (
            _resumir(recorrido.paradas, nombres),
            _resumir(datos.paradas, nombres),
        )
        recorrido.paradas.clear()
        # Las anteriores salen primero, porque las nuevas ocupan las mismas posiciones
        db.flush()
        recorrido.paradas.extend(
            Parada(posicion=n, **p.model_dump()) for n, p in enumerate(datos.paradas, start=1)
        )
    return cambios


@router.post("/recorridos", status_code=201)
def crear(datos: RecorridoNuevo, db: DB, admin: Admin) -> RecorridoAdmin:
    recorrido = Recorrido(
        codigo=nuevo_codigo(), nombre=datos.nombre, descripcion="", publicado=False
    )
    db.add(recorrido)
    db.flush()
    cambios = _aplicar(db, recorrido, datos)
    registrar(db, admin, "recorrido", recorrido.id, recorrido.nombre, "crear", cambios)
    db.commit()
    db.expire_all()
    return _admin(_leer(db, recorrido.id))


@router.put("/recorridos/{recorrido_id}")
def editar(
    recorrido_id: uuid.UUID,
    datos: RecorridoNuevo,
    db: DB,
    admin: Admin,
    base: str | None = None,
) -> RecorridoAdmin:
    if db.get(Recorrido, recorrido_id, with_for_update=True) is None:
        raise HTTPException(404, "No se encontró el recorrido")
    recorrido = _leer(db, recorrido_id)
    exigir_sin_cambios(base, _editable(recorrido))
    if cambios := _aplicar(db, recorrido, datos):
        registrar(db, admin, "recorrido", recorrido.id, recorrido.nombre, "editar", cambios)
    db.commit()
    db.expire_all()
    return _admin(_leer(db, recorrido_id))


@router.delete("/recorridos/{recorrido_id}", status_code=204)
def eliminar(recorrido_id: uuid.UUID, db: DB, admin: Admin) -> None:
    recorrido = _leer(db, recorrido_id)
    registrar(db, admin, "recorrido", recorrido.id, recorrido.nombre, "borrar")
    db.delete(recorrido)
    db.commit()
