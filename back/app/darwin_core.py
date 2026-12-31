"""Exporta las fichas publicadas como lista de taxones, con los términos de Darwin Core."""

import csv
import io

from sqlalchemy import select
from sqlalchemy.orm import Session, contains_eager

from app.config import get_config
from app.models import Especie, EspecieVersion, Estado

TERMINOS = {
    "scientificName": "nombre_cientifico",
    "kingdom": "reino",
    "phylum": "filo",
    "class": "clase",
    "order": "orden",
    "family": "familia",
    "genus": "genero",
    "vernacularName": "nombre_comun",
}


def csv_de_taxones(db: Session) -> str:
    versiones = db.scalars(
        select(EspecieVersion)
        .join(EspecieVersion.especie)
        .options(contains_eager(EspecieVersion.especie))
        .where(EspecieVersion.estado == Estado.PUBLICADA, Especie.eliminada_en.is_(None))
        .order_by(EspecieVersion.nombre_cientifico)
    )
    salida = io.StringIO()
    # Con BOM, para que Excel también lea bien las tildes
    salida.write("\ufeff")
    tabla = csv.writer(salida)
    tabla.writerow(["taxonID", *TERMINOS, "modified", "references"])
    for v in versiones:
        codigo = v.especie.codigo
        enlace = f"{get_config().sitio_url.rstrip('/')}/fichas/{codigo}"
        campos = [getattr(v, campo) for campo in TERMINOS.values()]
        tabla.writerow([codigo, *campos, v.modificada_en.date().isoformat(), enlace])
    return salida.getvalue()
