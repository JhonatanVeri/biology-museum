"""Consultas a la API de Clerk con la clave secreta del servidor."""

from datetime import UTC, datetime

import httpx
from fastapi import HTTPException

from app.config import get_config
from app.schemas import SesionSalida


def consultar(ruta: str, **parametros: str | int):
    clave = get_config().clerk_secret_key
    if not clave:
        raise HTTPException(503, "Falta configurar Clerk en el servidor")
    try:
        respuesta = httpx.get(
            f"https://api.clerk.com/v1{ruta}",
            params=parametros,
            headers={"Authorization": f"Bearer {clave}"},
            timeout=10,
        )
        respuesta.raise_for_status()
    except httpx.HTTPError as e:
        raise HTTPException(503, "No se pudo consultar Clerk. Intenta de nuevo") from e
    return respuesta.json()


def _fecha(milisegundos: int) -> datetime:
    return datetime.fromtimestamp(milisegundos / 1000, UTC)


def _unir(actividad: dict, *campos: str) -> str:
    return ", ".join(filter(None, (actividad.get(c) for c in campos)))


def sesiones(clerk_id: str) -> list[SesionSalida]:
    """Las que Clerk conserva, de la más reciente a la más antigua. Las viejas las borra Clerk."""
    datos = consultar("/sessions", user_id=clerk_id, limit=100)
    # Clerk responde con una lista o, si pagina, con la lista dentro de `data`
    lista = datos["data"] if isinstance(datos, dict) else datos
    resultado = []
    for s in lista:
        actividad = s.get("latest_activity") or {}
        resultado.append(
            SesionSalida(
                id=s["id"],
                activa=s["status"] == "active",
                inicio=_fecha(s["created_at"]),
                ultima_actividad=_fecha(s["last_active_at"]),
                dispositivo=_unir(actividad, "browser_name", "device_type"),
                lugar=_unir(actividad, "city", "country"),
            )
        )
    return sorted(resultado, key=lambda s: s.ultima_actividad, reverse=True)
