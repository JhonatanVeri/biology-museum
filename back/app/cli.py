"""Comandos de mantenimiento.

python -m app.cli super-admin correo   nombra al primer super admin
python -m app.cli ejemplos             carga fichas de ejemplo (solo en desarrollo)
"""

import sys

from sqlalchemy import func, select

from app.auditoria import registrar
from app.config import get_config
from app.db import SessionLocal
from app.models import Especie, EspecieVersion, Estado, Rol, Usuario

EJEMPLOS = [
    {
        "codigo": "EJEMPL02",
        "categoria": "Mamíferos",
        "especie_nombre": "ornatus",
        "nombre_comun": "Oso de anteojos",
        "nombre_cientifico": "Tremarctos ornatus",
        "estado_conservacion": "Vulnerable",
        "area_distribucion": "Andes tropicales, de Venezuela a Bolivia.",
    },
    {
        "codigo": "EJEMPL03",
        "categoria": "Aves",
        "especie_nombre": "gryphus",
        "nombre_comun": "Cóndor de los Andes",
        "nombre_cientifico": "Vultur gryphus",
        "estado_conservacion": "Vulnerable",
        "area_distribucion": "Cordillera de los Andes, de Venezuela a Tierra del Fuego.",
    },
    {
        "codigo": "EJEMPL04",
        "categoria": "Aves",
        "especie_nombre": "ensifera",
        "nombre_comun": "Colibrí pico de espada",
        "nombre_cientifico": "Ensifera ensifera",
        "estado_conservacion": "Preocupación menor",
        "area_distribucion": "Bosques andinos de Venezuela, Colombia, Ecuador, Perú y Bolivia.",
    },
]


def super_admin(correo: str) -> None:
    """El primero se nombra aquí; la persona debe haber entrado una vez al panel."""
    with SessionLocal() as db:
        consulta = select(Usuario).where(func.lower(Usuario.correo) == correo.lower())
        usuario = db.scalars(consulta).one_or_none()
        if usuario is None:
            sys.exit(f"{correo} no está registrado: debe iniciar sesión en el panel primero")
        cambio = {"rol": (usuario.rol, Rol.SUPER_ADMIN)}
        registrar(db, None, "usuario", usuario.id, usuario.nombre, "editar", cambio)
        usuario.rol = Rol.SUPER_ADMIN
        db.commit()
    print(f"{correo} ya es super admin")


def ejemplos() -> None:
    if get_config().entorno != "desarrollo":
        sys.exit("Los ejemplos solo se cargan con ENTORNO=desarrollo")
    with SessionLocal() as db:
        for ejemplo in EJEMPLOS:
            datos = dict(ejemplo)
            codigo = datos.pop("codigo")
            if db.scalar(select(Especie.id).where(Especie.codigo == codigo)):
                continue
            version = EspecieVersion(
                numero=1, estado=Estado.PUBLICADA, autor="Dato de ejemplo", **datos
            )
            db.add(Especie(codigo=codigo, versiones=[version]))
        db.commit()
    print("Ejemplos listos")


if __name__ == "__main__":
    match sys.argv[1:]:
        case ["super-admin", correo]:
            super_admin(correo)
        case ["ejemplos"]:
            ejemplos()
        case _:
            sys.exit(__doc__)
