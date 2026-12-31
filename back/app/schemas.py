import re
import uuid
from datetime import date, datetime
from typing import Annotated

from pydantic import BaseModel, BeforeValidator, ConfigDict, Field, StringConstraints

from app.models import Estado, Origen, Rol


def _sin_controles(valor: object) -> object:
    """Al pegar desde PDF o Word llegan caracteres invisibles que dañan la base y los archivos."""
    if not isinstance(valor, str):
        return valor
    return re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f\ud800-\udfff\ufffe\uffff]", "", valor)


Limpio = BeforeValidator(_sin_controles)
Corto = Annotated[str, Limpio, StringConstraints(strip_whitespace=True, max_length=160)]
Obligatorio = Annotated[
    str, Limpio, StringConstraints(strip_whitespace=True, min_length=1, max_length=160)
]
Medio = Annotated[str, Limpio, StringConstraints(strip_whitespace=True, max_length=80)]
Largo = Annotated[str, Limpio, StringConstraints(strip_whitespace=True, max_length=5000)]


class Salida(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class ContenidoFicha(BaseModel):
    categoria: Annotated[
        str, Limpio, StringConstraints(strip_whitespace=True, min_length=1, max_length=80)
    ]
    especie_nombre: Obligatorio
    nombre_comun: Obligatorio
    nombre_cientifico: Obligatorio
    medidas: Largo = ""
    estado_conservacion: Medio = ""
    area_distribucion: Largo = ""
    autor: Corto = ""
    reino: Medio = ""
    filo: Medio = ""
    clase: Medio = ""
    orden: Medio = ""
    familia: Medio = ""
    genero: Medio = ""


class ImagenSalida(BaseModel):
    orden: int
    url: str


class FichaPublica(ContenidoFicha):
    codigo: str
    version: int
    actualizada_en: datetime
    imagenes: list[ImagenSalida]


class PaginaPublica(BaseModel):
    total: int
    fichas: list[FichaPublica]


class VersionSalida(ContenidoFicha):
    numero: int
    estado: Estado
    creada_en: datetime
    modificada_en: datetime
    imagenes: list[ImagenSalida]


class FichaAdmin(BaseModel):
    id: uuid.UUID
    codigo: str
    eliminada_en: datetime | None
    versiones: list[VersionSalida]


class EtiquetaQR(BaseModel):
    codigo: str
    nombre_comun: str
    nombre_cientifico: str
    direccion: str
    svg: str


class FilaImportada(BaseModel):
    fila: int
    nombre: str
    motivo: str


class ResultadoImportacion(BaseModel):
    listas: int
    ejemplos: list[str]
    problemas: list[FilaImportada]


class PaginaAdmin(BaseModel):
    total: int
    fichas: list[FichaAdmin]


class ImagenNueva(BaseModel):
    orden: int = Field(ge=1, le=3)
    public_id: str = Field(max_length=255)
    url: str = Field(max_length=1000)


class FotoGaleriaNueva(BaseModel):
    public_id: str = Field(max_length=255)
    url: str = Field(max_length=1000)


class FotoGaleriaSalida(Salida):
    id: uuid.UUID
    url: str


class OrdenFotos(BaseModel):
    ids: list[uuid.UUID] = Field(max_length=100)


class VisitaNueva(BaseModel):
    origen: Origen


class UsuarioSalida(Salida):
    id: uuid.UUID
    nombre: str
    correo: str
    rol: Rol | None
    activo: bool
    creado_en: datetime


class SesionSalida(BaseModel):
    id: str
    activa: bool
    inicio: datetime
    ultima_actividad: datetime
    dispositivo: str
    lugar: str


class CambioUsuario(BaseModel):
    rol: Rol | None = None
    activo: bool | None = None


class AuditoriaSalida(BaseModel):
    id: int
    fecha: datetime
    usuario: str
    entidad: str
    etiqueta: str
    accion: str
    campo: str | None
    valor_anterior: str | None
    valor_nuevo: str | None


class PaginaAuditoria(BaseModel):
    total: int
    registros: list[AuditoriaSalida]


class FichaVista(BaseModel):
    codigo: str
    nombre_comun: str
    nombre_cientifico: str
    qr: int
    web: int
    total: int


class DiaVisitas(BaseModel):
    dia: date
    qr: int
    web: int


class Estadisticas(BaseModel):
    dias: int
    qr: int
    web: int
    total: int
    fichas_publicadas: int
    mas_vistas: list[FichaVista]
    por_dia: list[DiaVisitas]


class Servicio(BaseModel):
    nombre: str
    ok: bool
    detalle: str
