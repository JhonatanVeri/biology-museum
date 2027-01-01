"""Reglas de las fichas: versiones, publicación, imágenes y papelera."""

import hashlib
import json
import secrets
import time
import uuid
from datetime import timedelta

from fastapi import HTTPException
from sqlalchemy import ColumnElement, delete, func, or_, select
from sqlalchemy.orm import Session

from app import cloudinary
from app.auditoria import registrar
from app.config import get_config
from app.models import (
    Descarga,
    Especie,
    EspecieVersion,
    Estado,
    FotoGaleria,
    Imagen,
    Usuario,
    VersionImagen,
    ahora,
)
from app.schemas import ContenidoFicha, ImagenNueva, ImagenSalida

CAMPOS = tuple(ContenidoFicha.model_fields)
VIGENTES = (Estado.PUBLICADA, Estado.PRIVADA)
# Sin 0/O ni 1/I/L, para que el código impreso se pueda dictar
LETRAS = "23456789ABCDEFGHJKMNPQRSTUVWXYZ"


def contenido(v: EspecieVersion) -> dict[str, str]:
    return {c: getattr(v, c) for c in CAMPOS}


RANGOS = {
    "reino": "Reino",
    "filo": "filo",
    "clase": "clase",
    "orden": "orden",
    "familia": "familia",
    "genero": "género",
}


RANGOS_EN = ("Kingdom", "phylum", "class", "order", "family", "genus")


def clasificacion(v: EspecieVersion, idioma: str = "es") -> str:
    """Por ejemplo: «Reino Animalia, filo Chordata, clase Aves»."""
    nombres = RANGOS_EN if idioma == "en" else RANGOS.values()
    rangos = zip(RANGOS, nombres, strict=True)
    texto = ", ".join(f"{n} {valor}" for r, n in rangos if (valor := getattr(v, r)))
    return texto[:1].upper() + texto[1:]


def imagenes(v: EspecieVersion) -> list[ImagenSalida]:
    return [ImagenSalida(orden=i.orden, url=i.imagen.url) for i in v.imagenes]


def escapar_like(texto: str) -> str:
    return texto.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


CON_TILDE, SIN_TILDE = "áéíóúüñ", "aeiouun"


def coincide(texto: str, *columnas) -> ColumnElement[bool]:
    """Busca sin importar mayúsculas ni tildes: «condor» encuentra «Cóndor»."""
    plano = texto.strip().lower().translate(str.maketrans(CON_TILDE, SIN_TILDE))
    patron = f"%{escapar_like(plano)}%"
    return or_(
        *(
            func.translate(func.lower(c), CON_TILDE, SIN_TILDE).like(patron, escape="\\")
            for c in columnas
        )
    )


def buscar_especie(db: Session, especie_id: uuid.UUID, *, eliminada: bool = False) -> Especie:
    """Bloquea la ficha hasta terminar: dos admins no pueden publicar a la vez."""
    especie = db.scalar(select(Especie).where(Especie.id == especie_id).with_for_update())
    if especie is None or (especie.eliminada_en is not None) != eliminada:
        raise HTTPException(404, "No se encontró la ficha")
    return especie


def buscar_version(especie: Especie, numero: int) -> EspecieVersion:
    version = next((v for v in especie.versiones if v.numero == numero), None)
    if version is None:
        raise HTTPException(404, "No se encontró esa versión")
    return version


def _editable(version: EspecieVersion) -> None:
    if version.estado == Estado.ANTIGUA:
        raise HTTPException(409, "Una versión antigua no se edita: publícala de nuevo o crea otra")


def _marcar(version: EspecieVersion, usuario: Usuario) -> None:
    version.modificada_por = usuario.id
    version.modificada_en = ahora()


def _etiqueta(v: EspecieVersion) -> str:
    return f"{v.nombre_comun} (v{v.numero})"


def nuevo_codigo() -> str:
    return "".join(secrets.choice(LETRAS) for _ in range(8))


def crear(db: Session, usuario: Usuario, datos: ContenidoFicha) -> Especie:
    especie = Especie(codigo=nuevo_codigo())
    version = EspecieVersion(
        numero=1, creada_por=usuario.id, modificada_por=usuario.id, **datos.model_dump()
    )
    especie.versiones.append(version)
    db.add(especie)
    db.flush()
    cambios = {c: (None, valor) for c, valor in contenido(version).items() if valor}
    registrar(db, usuario, "especie", especie.id, _etiqueta(version), "crear", cambios)
    return especie


def editar(
    db: Session,
    usuario: Usuario,
    especie: Especie,
    numero: int,
    datos: ContenidoFicha,
    base: str | None = None,
) -> None:
    version = buscar_version(especie, numero)
    _editable(version)
    antes = contenido(version)
    cambios = {c: (antes[c], v) for c, v in datos.model_dump().items() if antes[c] != v}
    if not cambios:
        return
    exigir_sin_cambios(base, antes)
    for campo, (_, nuevo) in cambios.items():
        setattr(version, campo, nuevo)
    _marcar(version, usuario)
    registrar(db, usuario, "especie", especie.id, _etiqueta(version), "editar", cambios)


def nueva_version(db: Session, usuario: Usuario, especie: Especie) -> None:
    """Copia la versión vigente a un borrador. Las fotos se comparten, no se duplican."""
    if any(v.estado == Estado.BORRADOR for v in especie.versiones):
        raise HTTPException(409, "Esta ficha ya tiene un borrador")
    base = next((v for v in especie.versiones if v.estado in VIGENTES), especie.versiones[0])
    version = EspecieVersion(
        numero=especie.versiones[0].numero + 1,
        creada_por=usuario.id,
        modificada_por=usuario.id,
        imagenes=[VersionImagen(orden=i.orden, imagen_id=i.imagen_id) for i in base.imagenes],
        **contenido(base),
    )
    especie.versiones.append(version)
    registrar(db, usuario, "especie", especie.id, _etiqueta(version), "crear_version")


def cambiar_estado(
    db: Session, usuario: Usuario, especie: Especie, numero: int, nuevo: Estado
) -> None:
    """Deja vigente una versión. Si era antigua, esto es la reversión."""
    version = buscar_version(especie, numero)
    if version.estado == nuevo:
        return
    if nuevo == Estado.PUBLICADA and not version.imagenes:
        raise HTTPException(409, "Agrega al menos una imagen antes de publicar")
    for otra in especie.versiones:
        if otra is not version and otra.estado in VIGENTES:
            cambio = {"estado": (otra.estado.value, Estado.ANTIGUA.value)}
            registrar(db, usuario, "especie", especie.id, _etiqueta(otra), "reemplazar", cambio)
            otra.estado = Estado.ANTIGUA
    # La anterior debe salir primero: la base solo admite una vigente
    db.flush()
    accion = "revertir" if version.estado == Estado.ANTIGUA else "cambiar_estado"
    cambio = {"estado": (version.estado.value, nuevo.value)}
    registrar(db, usuario, "especie", especie.id, _etiqueta(version), accion, cambio)
    version.estado = nuevo
    _marcar(version, usuario)


def poner_imagen(
    db: Session, usuario: Usuario, especie: Especie, numero: int, datos: ImagenNueva
) -> None:
    version = buscar_version(especie, numero)
    _editable(version)
    if not cloudinary.es_nuestra(datos.public_id, datos.url):
        raise HTTPException(422, "La imagen no viene del Cloudinary del museo")
    en_portada = select(FotoGaleria.id).where(FotoGaleria.public_id == datos.public_id)
    usada = select(Imagen.id).where(Imagen.public_id == datos.public_id)
    if db.scalar(usada) or db.scalar(en_portada):
        raise HTTPException(409, "Esa imagen ya está registrada")
    if datos.orden != 1 and not any(i.orden == 1 for i in version.imagenes):
        raise HTTPException(409, "Agrega primero la imagen principal")
    imagen = Imagen(especie_id=especie.id, public_id=datos.public_id, url=datos.url)
    db.add(imagen)
    actual = next((i for i in version.imagenes if i.orden == datos.orden), None)
    cambio = {f"imagen_{datos.orden}": (actual.imagen.url if actual else None, datos.url)}
    if actual:
        actual.imagen = imagen
    else:
        version.imagenes.append(VersionImagen(orden=datos.orden, imagen=imagen))
    _marcar(version, usuario)
    registrar(db, usuario, "especie", especie.id, _etiqueta(version), "imagen", cambio)


def quitar_imagen(db: Session, usuario: Usuario, especie: Especie, numero: int, orden: int) -> None:
    """La quita solo de esta versión; las demás la conservan."""
    version = buscar_version(especie, numero)
    _editable(version)
    actual = next((i for i in version.imagenes if i.orden == orden), None)
    if actual is None:
        raise HTTPException(404, "No se encontró esa imagen")
    if orden == 1 and (len(version.imagenes) > 1 or version.estado == Estado.PUBLICADA):
        raise HTTPException(409, "La imagen principal no se quita: reemplázala por otra")
    version.imagenes.remove(actual)
    _marcar(version, usuario)
    cambio = {f"imagen_{orden}": (actual.imagen.url, None)}
    registrar(db, usuario, "especie", especie.id, _etiqueta(version), "imagen", cambio)


def eliminar(db: Session, usuario: Usuario, especie: Especie) -> None:
    especie.eliminada_en = ahora()
    registrar(db, usuario, "especie", especie.id, _etiqueta(especie.versiones[0]), "eliminar")


def restaurar(db: Session, usuario: Usuario, especie: Especie) -> None:
    especie.eliminada_en = None
    registrar(db, usuario, "especie", especie.id, _etiqueta(especie.versiones[0]), "restaurar")


def purgar(db: Session) -> dict[str, int]:
    """Borra para siempre lo que lleva más de 30 días en la papelera, ficha por ficha.

    Cada una se confirma por separado y se para a los 20 segundos: así lo avanzado no se pierde
    si la función se queda sin tiempo, y una foto que falla no frena a las demás.
    """
    db.execute(delete(Descarga).where(Descarga.fecha < ahora() - timedelta(days=1)))
    db.commit()
    limite = ahora() - timedelta(days=get_config().dias_para_restaurar)
    inicio = time.monotonic()
    borradas = 0
    pendientes: list[uuid.UUID] = []
    while borradas < 20 and time.monotonic() - inicio < 20:
        especie = db.scalar(
            select(Especie)
            .where(Especie.eliminada_en < limite, Especie.id.not_in(pendientes))
            .order_by(Especie.eliminada_en)
            .limit(1)
            .with_for_update(skip_locked=True)
        )
        if especie is None:
            break
        # Una foto que también está en la portada no se borra de Cloudinary
        fotos = db.scalars(
            select(Imagen.public_id).where(
                Imagen.especie_id == especie.id,
                Imagen.public_id.not_in(select(FotoGaleria.public_id)),
            )
        ).all()
        # Si Cloudinary falla se deja para mañana: borrar la ficha perdería el rastro de la foto
        if fotos and not (
            get_config().cloudinary_listo and all(cloudinary.borrar(f) for f in fotos)
        ):
            pendientes.append(especie.id)
            continue
        registrar(db, None, "especie", especie.id, _etiqueta(especie.versiones[0]), "purgar")
        db.flush()
        db.execute(
            delete(Especie).where(Especie.id == especie.id),
            execution_options={"synchronize_session": False},
        )
        db.commit()
        borradas += 1
    return {"borradas": borradas, "pendientes": len(pendientes)}


# Los únicos estados con los que se publica el lugar de colecta, sin tildes y en minúsculas
SIN_RIESGO = frozenset(
    ("preocupacion menor", "lc", "casi amenazada", "nt", "least concern", "near threatened")
)


def lugar_publico(v: EspecieVersion) -> str:
    """De una especie amenazada no se publica dónde se colectó: ayudaría a capturarla.

    El estado es texto libre, así que ante la duda (vacío o desconocido) no se publica.
    """
    estado = v.estado_conservacion.strip().lower()
    plano = estado.translate(str.maketrans(CON_TILDE, SIN_TILDE))
    return v.lugar_colecta if plano in SIN_RIESGO else ""


def huella(datos: object) -> str:
    """Identifica un contenido, para saber si cambió desde que alguien lo abrió."""
    texto = json.dumps(datos, sort_keys=True, default=str)
    return hashlib.sha256(texto.encode()).hexdigest()[:16]


def exigir_sin_cambios(base: str | None, actual: object) -> None:
    if base is not None and base != huella(actual):
        raise HTTPException(
            409, "Otra persona cambió esto. Copia lo que escribiste y recarga la página"
        )


def ubicacion(v: EspecieVersion, idioma: str = "es") -> str:
    """Por ejemplo: «Sala 2, vitrina 4»."""
    sala, vitrina = ("room", "display case") if idioma == "en" else ("sala", "vitrina")
    partes = [f"{n} {valor}" for n, valor in ((sala, v.sala), (vitrina, v.vitrina)) if valor]
    texto = ", ".join(partes)
    return texto[:1].upper() + texto[1:]
