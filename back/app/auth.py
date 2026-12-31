"""Valida la sesión de Clerk y decide quién puede entrar a cada parte."""

from collections.abc import Callable
from functools import lru_cache
from typing import Annotated

import jwt
from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select

from app.config import get_config
from app.db import DB
from app.models import Rol, Usuario

_bearer = HTTPBearer(auto_error=False)


@lru_cache
def _llaves(issuer: str) -> jwt.PyJWKClient:
    return jwt.PyJWKClient(f"{issuer}/.well-known/jwks.json", cache_keys=True)


def clerk_id_actual(
    credenciales: Annotated[HTTPAuthorizationCredentials | None, Depends(_bearer)],
) -> str:
    if credenciales is None:
        raise HTTPException(401, "Inicia sesión para continuar")
    config = get_config()
    # El emisor sale de la configuración y no del token: un token ajeno no elige sus llaves
    issuer = config.clerk_issuer.rstrip("/")
    if not issuer:
        raise HTTPException(503, "Falta configurar Clerk en el servidor")
    token = credenciales.credentials
    try:
        llave = _llaves(issuer).get_signing_key_from_jwt(token)
        datos = jwt.decode(
            token,
            llave.key,
            algorithms=["RS256"],
            issuer=issuer,
            leeway=30,
            options={"verify_aud": False, "require": ["exp", "sub"]},
        )
    except jwt.PyJWKClientConnectionError as e:
        raise HTTPException(503, "No se pudo consultar Clerk. Intenta de nuevo") from e
    except jwt.PyJWTError as e:
        raise HTTPException(401, "La sesión no es válida o ya venció") from e
    # `azp` es el sitio que pidió el token
    if datos.get("azp") not in config.origenes:
        raise HTTPException(401, "Origen no autorizado")
    return datos["sub"]


ClerkId = Annotated[str, Depends(clerk_id_actual)]


def usuario_registrado(clerk_id: ClerkId, db: DB) -> Usuario:
    """Exige una cuenta activa, aunque todavía no tenga rol."""
    usuario = db.scalar(select(Usuario).where(Usuario.clerk_id == clerk_id))
    if usuario is None:
        raise HTTPException(403, "Tu cuenta aún no está registrada")
    if not usuario.activo:
        raise HTTPException(403, "Tu cuenta está desactivada")
    return usuario


def requiere(*roles: Rol) -> Callable[[Usuario], Usuario]:
    """El super admin no pasa por defecto: solo entra donde se le nombra."""

    def verificar(usuario: Annotated[Usuario, Depends(usuario_registrado)]) -> Usuario:
        if usuario.rol is None:
            raise HTTPException(403, "Tu cuenta está pendiente de activación")
        if usuario.rol not in roles:
            raise HTTPException(403, "No tienes permiso para esta sección")
        return usuario

    return verificar


Registrado = Annotated[Usuario, Depends(usuario_registrado)]
Admin = Annotated[Usuario, Depends(requiere(Rol.ADMIN))]
SuperAdmin = Annotated[Usuario, Depends(requiere(Rol.SUPER_ADMIN))]
CualquierAdmin = Annotated[Usuario, Depends(requiere(Rol.ADMIN, Rol.SUPER_ADMIN))]
