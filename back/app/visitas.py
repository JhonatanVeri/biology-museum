"""Límite de visitas contadas por conexión, para que las estadísticas no se puedan inflar.

No se guarda la IP: solo un resumen que cambia cada día. El límite es holgado porque un curso
entero sale a internet por la misma red del museo.
"""

import hashlib
import uuid
from datetime import timedelta

from fastapi import Request
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.config import get_config
from app.models import Visita, ahora

POR_FICHA_POR_HORA = 40
EN_TOTAL_POR_HORA = 400


def huella(peticion: Request) -> str:
    config = get_config()
    # En Vercel esta cabecera la pone la plataforma; en desarrollo cualquiera podría inventarla
    ip = peticion.headers.get("x-real-ip") if config.entorno != "desarrollo" else None
    ip = ip or (peticion.client.host if peticion.client else "")
    dia = ahora().date().isoformat()
    return hashlib.sha256(f"{ip}|{dia}|{config.database_url}".encode()).hexdigest()


def cabe(db: Session, visitante: str, especie_id: uuid.UUID) -> bool:
    desde = ahora() - timedelta(hours=1)
    ficha, total = db.execute(
        select(func.count().filter(Visita.especie_id == especie_id), func.count()).where(
            Visita.visitante == visitante, Visita.fecha >= desde
        )
    ).one()
    return ficha < POR_FICHA_POR_HORA and total < EN_TOTAL_POR_HORA
