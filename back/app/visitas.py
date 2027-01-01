"""Límite de visitas contadas por conexión, para que las estadísticas no se puedan inflar.

No se guarda la IP: solo un resumen que cambia cada día. El límite es holgado porque un curso
entero sale a internet por la misma red del museo.
"""

import hashlib
import ipaddress
import uuid
from datetime import timedelta

from fastapi import Request
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.config import get_config
from app.models import Descarga, EventoRecorrido, Visita, ahora

POR_FICHA_POR_HORA = 40
EN_TOTAL_POR_HORA = 400
DESCARGAS_POR_HORA = 200


def _red(ip: str) -> str:
    """En IPv6 cada equipo dispone de un /64 entero: se cuenta la red, no la dirección."""
    try:
        direccion = ipaddress.ip_address(ip)
    except ValueError:
        return ip
    if direccion.version == 4:
        return ip
    return str(ipaddress.ip_network(f"{ip}/64", strict=False))


def _turno(db: Session, visitante: str) -> None:
    """Peticiones simultáneas de la misma conexión se cuentan de una en una."""
    db.execute(select(func.pg_advisory_xact_lock(func.hashtext(visitante))))


def huella(peticion: Request) -> str:
    config = get_config()
    # En Vercel esta cabecera la pone la plataforma; en desarrollo cualquiera podría inventarla
    ip = peticion.headers.get("x-real-ip") if config.entorno != "desarrollo" else None
    ip = _red(ip or (peticion.client.host if peticion.client else ""))
    dia = ahora().date().isoformat()
    return hashlib.sha256(f"{ip}|{dia}|{config.database_url}".encode()).hexdigest()


def cabe(db: Session, visitante: str, especie_id: uuid.UUID) -> bool:
    _turno(db, visitante)
    desde = ahora() - timedelta(hours=1)
    ficha, total = db.execute(
        select(func.count().filter(Visita.especie_id == especie_id), func.count()).where(
            Visita.visitante == visitante, Visita.fecha >= desde
        )
    ).one()
    return ficha < POR_FICHA_POR_HORA and total < EN_TOTAL_POR_HORA


def cabe_evento(db: Session, visitante: str, recorrido_id: uuid.UUID) -> bool:
    _turno(db, visitante)
    consulta = select(func.count()).where(
        EventoRecorrido.visitante == visitante,
        EventoRecorrido.recorrido_id == recorrido_id,
        EventoRecorrido.fecha >= ahora() - timedelta(hours=1),
    )
    return db.scalar(consulta) < POR_FICHA_POR_HORA


def anotar_descarga(db: Session, visitante: str) -> bool:
    """La anota si todavía cabe. Devuelve si se puede atender."""
    _turno(db, visitante)
    consulta = select(func.count()).where(
        Descarga.visitante == visitante, Descarga.fecha >= ahora() - timedelta(hours=1)
    )
    if db.scalar(consulta) >= DESCARGAS_POR_HORA:
        return False
    db.add(Descarga(visitante=visitante))
    db.commit()
    return True
