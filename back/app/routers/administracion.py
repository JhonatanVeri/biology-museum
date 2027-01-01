"""Cuentas, auditoría, estadísticas y estado del sistema."""

import hmac
import uuid
from datetime import timedelta
from typing import Annotated
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Header, HTTPException, Query
from sqlalchemy import Date, cast, func, select, text
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.orm import joinedload

from app import clerk, servicios
from app.auditoria import registrar
from app.auth import Admin, ClerkId, CualquierAdmin, Registrado, SuperAdmin
from app.config import get_config
from app.db import DB
from app.models import (
    Auditoria,
    Especie,
    EspecieVersion,
    Estado,
    EventoRecorrido,
    Origen,
    Recorrido,
    Rol,
    Usuario,
    Visita,
    ahora,
)
from app.schemas import (
    AuditoriaSalida,
    CambioUsuario,
    DiaVisitas,
    Estadisticas,
    FichaVista,
    PaginaAuditoria,
    RecorridoVisto,
    Servicio,
    SesionSalida,
    UsuarioSalida,
)

router = APIRouter()
BOGOTA = "America/Bogota"


@router.post("/cuenta/registro", tags=["cuenta"])
def registrarse(clerk_id: ClerkId, db: DB) -> UsuarioSalida:
    """Se llama al entrar. Una cuenta nueva queda sin rol hasta que el super admin la apruebe."""
    usuario = db.scalar(select(Usuario).where(Usuario.clerk_id == clerk_id))
    if usuario is None:
        usuario = Usuario(clerk_id=clerk_id, activo=True, **_datos_de_clerk(clerk_id))
        db.add(usuario)
        try:
            db.commit()
        except IntegrityError:
            # Dos pestañas entraron a la vez: la otra ya la creó
            db.rollback()
            usuario = db.scalars(select(Usuario).where(Usuario.clerk_id == clerk_id)).one()
    return UsuarioSalida.model_validate(usuario)


def _datos_de_clerk(clerk_id: str) -> dict[str, str]:
    datos = clerk.consultar(f"/users/{clerk_id}")
    principal = datos.get("primary_email_address_id")
    correos = datos.get("email_addresses", [])
    correo = next((c["email_address"] for c in correos if c["id"] == principal), "")
    nombre = " ".join(filter(None, (datos.get("first_name"), datos.get("last_name"))))
    return {"correo": correo, "nombre": (nombre or correo or "Sin nombre")[:160]}


@router.get("/cuenta", tags=["cuenta"])
def mi_cuenta(usuario: Registrado) -> UsuarioSalida:
    return UsuarioSalida.model_validate(usuario)


@router.get("/usuarios", tags=["super admin"])
def listar_usuarios(db: DB, _: SuperAdmin) -> list[UsuarioSalida]:
    usuarios = db.scalars(select(Usuario).order_by(Usuario.creado_en.desc()))
    return [UsuarioSalida.model_validate(u) for u in usuarios]


@router.patch("/usuarios/{usuario_id}", tags=["super admin"])
def cambiar_usuario(
    usuario_id: uuid.UUID, datos: CambioUsuario, db: DB, super_admin: SuperAdmin
) -> UsuarioSalida:
    if usuario_id == super_admin.id:
        raise HTTPException(409, "No puedes cambiar tu propia cuenta")
    # Dos super admins quitándose el rol a la vez dejarían el sistema sin ninguno
    activos = db.scalars(
        select(Usuario.id)
        .where(Usuario.rol == Rol.SUPER_ADMIN, Usuario.activo)
        .order_by(Usuario.id)
        .with_for_update()
    ).all()
    if super_admin.id not in activos:
        raise HTTPException(403, "Ya no eres super admin")
    usuario = db.get(Usuario, usuario_id, with_for_update=True)
    if usuario is None:
        raise HTTPException(404, "No se encontró el usuario")
    cambios = {}
    for campo, nuevo in datos.model_dump(exclude_unset=True).items():
        if campo == "activo" and nuevo is None:
            continue
        if (antes := getattr(usuario, campo)) != nuevo:
            cambios[campo] = (antes, nuevo)
            setattr(usuario, campo, nuevo)
    if cambios:
        registrar(db, super_admin, "usuario", usuario.id, usuario.nombre, "editar", cambios)
        db.commit()
    return UsuarioSalida.model_validate(usuario)


@router.get("/usuarios/{usuario_id}/sesiones", tags=["super admin"])
def sesiones(usuario_id: uuid.UUID, db: DB, _: SuperAdmin) -> list[SesionSalida]:
    usuario = db.get(Usuario, usuario_id)
    if usuario is None:
        raise HTTPException(404, "No se encontró el usuario")
    return clerk.sesiones(usuario.clerk_id)


@router.get("/auditoria", tags=["auditoría"])
def ver_auditoria(
    db: DB,
    usuario: CualquierAdmin,
    entidad_id: uuid.UUID | None = None,
    pagina: Annotated[int, Query(ge=1, le=100_000)] = 1,
    por_pagina: Annotated[int, Query(ge=1, le=100)] = 30,
) -> PaginaAuditoria:
    """El super admin ve la de todos; cada admin, solo la suya."""
    filtros = []
    if usuario.rol != Rol.SUPER_ADMIN:
        filtros.append(Auditoria.usuario_id == usuario.id)
    if entidad_id:
        filtros.append(Auditoria.entidad_id == entidad_id)
    total = db.scalar(select(func.count()).select_from(Auditoria).where(*filtros))
    filas = db.scalars(
        select(Auditoria)
        .where(*filtros)
        .options(joinedload(Auditoria.usuario))
        .order_by(Auditoria.id.desc())
        .offset((pagina - 1) * por_pagina)
        .limit(por_pagina)
    )
    registros = [
        AuditoriaSalida(
            id=f.id,
            fecha=f.fecha,
            usuario=f.usuario.nombre if f.usuario else "Sistema",
            entidad=f.entidad,
            etiqueta=f.etiqueta,
            accion=f.accion,
            campo=f.campo,
            valor_anterior=f.valor_anterior,
            valor_nuevo=f.valor_nuevo,
        )
        for f in filas
    ]
    return PaginaAuditoria(total=total or 0, registros=registros)


@router.get("/estadisticas", tags=["estadísticas"])
def estadisticas(db: DB, _: Admin, dias: Annotated[int, Query(ge=1, le=365)] = 30) -> Estadisticas:
    hoy = ahora().astimezone(ZoneInfo(BOGOTA)).replace(hour=0, minute=0, second=0, microsecond=0)
    desde = hoy - timedelta(days=dias - 1)
    qr = func.count().filter(Visita.origen == Origen.QR)
    web = func.count().filter(Visita.origen == Origen.WEB)
    total_qr, total_web = db.execute(select(qr, web).where(Visita.fecha >= desde)).one()

    vigente = EspecieVersion.estado == Estado.PUBLICADA
    ranking = db.execute(
        select(
            Especie.codigo,
            EspecieVersion.nombre_comun,
            EspecieVersion.nombre_cientifico,
            qr,
            web,
            func.count(),
        )
        .select_from(Visita)
        .join(Especie, Especie.id == Visita.especie_id)
        .join(EspecieVersion, (EspecieVersion.especie_id == Especie.id) & vigente)
        .where(Visita.fecha >= desde, Especie.eliminada_en.is_(None))
        .group_by(Especie.codigo, EspecieVersion.nombre_comun, EspecieVersion.nombre_cientifico)
        .order_by(func.count().desc(), EspecieVersion.nombre_comun)
        .limit(10)
    ).all()

    dia = cast(func.timezone(BOGOTA, Visita.fecha), Date)
    por_dia = {
        d: (q, w)
        for d, q, w in db.execute(select(dia, qr, web).where(Visita.fecha >= desde).group_by(dia))
    }
    recorridos = db.execute(
        select(
            Recorrido.nombre,
            func.count().filter(EventoRecorrido.termino.is_(False)),
            func.count().filter(EventoRecorrido.termino),
        )
        .join(EventoRecorrido, EventoRecorrido.recorrido_id == Recorrido.id)
        .where(EventoRecorrido.fecha >= desde)
        .group_by(Recorrido.id)
        .order_by(func.count().desc(), Recorrido.nombre)
    )
    fechas = [(desde + timedelta(days=n)).date() for n in range(dias)]
    publicadas = db.scalar(
        select(func.count())
        .select_from(Especie)
        .where(Especie.eliminada_en.is_(None), Especie.versiones.any(vigente))
    )
    return Estadisticas(
        dias=dias,
        qr=total_qr,
        web=total_web,
        total=total_qr + total_web,
        fichas_publicadas=publicadas or 0,
        mas_vistas=[
            FichaVista(codigo=c, nombre_comun=n, nombre_cientifico=s, qr=q, web=w, total=t)
            for c, n, s, q, w, t in ranking
        ],
        recorridos=[RecorridoVisto(nombre=n, empezaron=e, terminaron=t) for n, e, t in recorridos],
        por_dia=[
            DiaVisitas(dia=f, qr=por_dia.get(f, (0, 0))[0], web=por_dia.get(f, (0, 0))[1])
            for f in fechas
        ],
    )


@router.get("/sistema", tags=["super admin"])
def estado_del_sistema(db: DB, _: SuperAdmin) -> list[Servicio]:
    config = get_config()
    commit = config.vercel_git_commit_sha[:7]
    migracion = db.scalar(text("select version_num from alembic_version"))

    def configurado(nombre: str, listo: bool) -> Servicio:
        detalle = "Configurado" if listo else "Faltan variables de entorno"
        return Servicio(nombre=nombre, ok=listo, detalle=detalle)

    return [
        Servicio(nombre="Base de datos", ok=True, detalle=f"Responde, migración {migracion}"),
        configurado(
            "Clerk (inicio de sesión)", bool(config.clerk_issuer and config.clerk_secret_key)
        ),
        configurado("Cloudinary (imágenes)", config.cloudinary_listo),
        configurado("Purga diaria de la papelera", bool(config.cron_secret)),
        Servicio(nombre="Versión de la API", ok=True, detalle=commit or config.entorno),
    ]


@router.get("/tareas/purgar", include_in_schema=False)
def purgar(db: DB, authorization: Annotated[str, Header()] = "") -> dict[str, int]:
    """La llama Vercel Cron, que se identifica con CRON_SECRET."""
    secreto = get_config().cron_secret
    if not secreto or not hmac.compare_digest(authorization.encode(), f"Bearer {secreto}".encode()):
        raise HTTPException(401, "No autorizado")
    resultado = servicios.purgar(db)
    db.commit()
    return resultado


@router.get("/salud", tags=["sistema"])
def salud(db: DB) -> dict[str, str]:
    try:
        db.execute(text("select 1"))
    except SQLAlchemyError as e:
        raise HTTPException(503, "La base de datos no responde") from e
    return {"estado": "ok"}
