import re
import uuid
from datetime import date, datetime
from typing import Annotated, Self

from pydantic import (
    AfterValidator,
    BaseModel,
    BeforeValidator,
    ConfigDict,
    Field,
    StringConstraints,
    model_validator,
)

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


def _fecha_parcial(valor: str) -> str:
    """Año, año y mes, o fecha completa: en las etiquetas antiguas no siempre está todo."""
    valor = valor.strip()
    if m := re.fullmatch(r"(\d{1,2})/(\d{1,2})/(\d{4})", valor):
        valor = f"{m[3]}-{int(m[2]):02}-{int(m[1]):02}"
    if valor:
        if not re.fullmatch(r"\d{4}(-\d{2}){0,2}", valor):
            raise ValueError("Usa AAAA, AAAA-MM o AAAA-MM-DD")
        date.fromisoformat(valor + "-01-01"[len(valor) - 4 :])
    return valor


Fecha = Annotated[str, AfterValidator(_fecha_parcial)]


class Salida(BaseModel):
    model_config = ConfigDict(from_attributes=True)


def _con_mayuscula(valor: str) -> str:
    """«aves» y «Aves» son la misma categoría."""
    return valor[:1].upper() + valor[1:]


class ContenidoFicha(BaseModel):
    categoria: Annotated[
        str,
        Limpio,
        StringConstraints(strip_whitespace=True, min_length=1, max_length=80),
        AfterValidator(_con_mayuscula),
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
    # Dónde está el ejemplar en el museo y de dónde salió
    sala: Medio = ""
    vitrina: Medio = ""
    numero_catalogo: Medio = ""
    fecha_colecta: Fecha = ""
    lugar_colecta: Largo = ""
    colector: Corto = ""
    # Explicación para quien no es biólogo, y las versiones en inglés
    resumen_sencillo: Largo = ""
    nombre_comun_en: Corto = ""
    resumen_sencillo_en: Largo = ""
    area_distribucion_en: Largo = ""


class ImagenSalida(BaseModel):
    orden: int
    url: str


class FichaPublica(ContenidoFicha):
    codigo: str
    version: int
    actualizada_en: datetime
    imagenes: list[ImagenSalida]


class FichaResumen(BaseModel):
    """Lo que necesitan la portada y el mapa del sitio."""

    codigo: str
    nombre_comun: str
    nombre_comun_en: str
    nombre_cientifico: str
    categoria: str
    actualizada_en: datetime
    imagenes: list[ImagenSalida]


class PaginaPublica(BaseModel):
    total: int
    fichas: list[FichaResumen]


class VersionSalida(ContenidoFicha):
    huella: str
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


Texto = Annotated[str, Limpio, StringConstraints(strip_whitespace=True, max_length=500)]
Opcion = Annotated[
    str, Limpio, StringConstraints(strip_whitespace=True, min_length=1, max_length=160)
]


class Pregunta(BaseModel):
    pregunta: Texto = ""
    opciones: list[Opcion] = Field(default=[], max_length=4)
    correcta: int | None = None
    explicacion: Texto = ""
    # Vacíos se muestran en español; una opción en blanco, también
    pregunta_en: Texto = ""
    opciones_en: list[Corto] = Field(default=[], max_length=4)
    explicacion_en: Texto = ""


class ParadaNueva(Pregunta):
    especie_id: uuid.UUID

    @model_validator(mode="after")
    def pregunta_completa(self) -> Self:
        if not self.pregunta:
            self.opciones, self.correcta, self.explicacion = [], None, ""
            self.pregunta_en, self.opciones_en, self.explicacion_en = "", [], ""
        elif len(self.opciones) < 2:
            raise ValueError("Cada pregunta necesita al menos dos opciones")
        elif self.correcta is None or not 0 <= self.correcta < len(self.opciones):
            raise ValueError("Cada pregunta necesita una opción correcta")
        return self


class RecorridoNuevo(BaseModel):
    nombre: Annotated[
        str, Limpio, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)
    ]
    descripcion: Texto = ""
    nombre_en: Annotated[str, Limpio, StringConstraints(strip_whitespace=True, max_length=120)] = ""
    descripcion_en: Texto = ""
    publicado: bool = False
    paradas: list[ParadaNueva] = Field(default=[], max_length=30)


class ParadaAdmin(Pregunta):
    especie_id: uuid.UUID
    nombre_comun: str
    # Falso si la ficha dejó de estar publicada: el público no ve esa parada
    visible: bool


class RecorridoAdmin(BaseModel):
    nombre_en: str
    descripcion_en: str
    huella: str
    id: uuid.UUID
    codigo: str
    nombre: str
    descripcion: str
    publicado: bool
    direccion: str
    svg: str
    paradas: list[ParadaAdmin]


class ParadaPublica(Pregunta):
    nombre_comun_en: str
    sala: str
    vitrina: str
    codigo: str
    nombre_comun: str
    nombre_cientifico: str
    imagen: str | None


class RecorridoResumen(BaseModel):
    nombre_en: str
    descripcion_en: str
    codigo: str
    nombre: str
    descripcion: str
    paradas: int
    imagen: str | None


class RecorridoPublico(BaseModel):
    nombre_en: str
    descripcion_en: str
    codigo: str
    nombre: str
    descripcion: str
    paradas: list[ParadaPublica]


class EventoNuevo(BaseModel):
    termino: bool


class RecorridoVisto(BaseModel):
    nombre: str
    empezaron: int
    terminaron: int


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
    recorridos: list[RecorridoVisto]


class Servicio(BaseModel):
    nombre: str
    ok: bool
    detalle: str
