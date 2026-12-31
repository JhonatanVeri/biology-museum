import segno

from app.config import get_config


def direccion(codigo: str) -> str:
    """`o=qr` permite contar estas visitas aparte de las de la web."""
    return f"{get_config().sitio_url.rstrip('/')}/fichas/{codigo}?o=qr"


def svg(codigo: str) -> str:
    """Nivel Q: se lee aunque la etiqueta pierda hasta una cuarta parte."""
    qr = segno.make(direccion(codigo), error="q", micro=False)
    return qr.svg_inline(border=4, omitsize=True, dark="#000", light="#fff")
