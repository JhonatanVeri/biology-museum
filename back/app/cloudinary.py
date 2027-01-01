import hashlib
import re
import time

import httpx

from app.config import get_config

CARPETA = "museo-biologia"


def firmar(parametros: dict[str, object]) -> str:
    texto = "&".join(f"{k}={v}" for k, v in sorted(parametros.items()))
    # Cloudinary define esta firma con SHA-1
    return hashlib.sha1((texto + get_config().cloudinary_api_secret).encode()).hexdigest()


def permiso_de_subida() -> dict[str, object]:
    """El navegador sube la foto directo a Cloudinary; el secreto nunca sale del servidor."""
    config = get_config()
    parametros = {
        "allowed_formats": "jpg,png,webp",
        "folder": CARPETA,
        "timestamp": int(time.time()),
    }
    return {
        **parametros,
        "firma": firmar(parametros),
        "api_key": config.cloudinary_api_key,
        "cloud_name": config.cloudinary_cloud_name,
    }


def es_nuestra(public_id: str, url: str) -> bool:
    """La URL debe ser exactamente la de ese archivo: con ella se muestra y con el id se borra."""
    nube = re.escape(get_config().cloudinary_cloud_name)
    base = rf"https://res\.cloudinary\.com/{nube}/image/upload/(?:v\d+/)?"
    patron = rf"{base}{re.escape(public_id)}\.\w+"
    return public_id.startswith(f"{CARPETA}/") and re.fullmatch(patron, url) is not None


def borrar(public_id: str) -> bool:
    config = get_config()
    parametros = {"public_id": public_id, "timestamp": int(time.time())}
    try:
        respuesta = httpx.post(
            f"https://api.cloudinary.com/v1_1/{config.cloudinary_cloud_name}/image/destroy",
            data={
                **parametros,
                "signature": firmar(parametros),
                "api_key": config.cloudinary_api_key,
            },
            timeout=10,
        )
    except httpx.HTTPError:
        return False
    return respuesta.is_success and respuesta.json().get("result") in ("ok", "not found")
