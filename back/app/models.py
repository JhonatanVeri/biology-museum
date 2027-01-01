"""Modelo de datos.

`Especie` es la ficha como tal (código del QR, papelera). Su contenido vive siempre en
`EspecieVersion`: así la versión actual y el historial nunca se contradicen.
"""

import enum
import uuid
from datetime import UTC, datetime

from sqlalchemy import (
    JSON,
    CheckConstraint,
    DateTime,
    Enum,
    ForeignKey,
    Index,
    String,
    Text,
    UniqueConstraint,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db import Base


def ahora() -> datetime:
    return datetime.now(UTC)


class Rol(enum.StrEnum):
    ADMIN = "admin"
    SUPER_ADMIN = "super_admin"


class Estado(enum.StrEnum):
    BORRADOR = "borrador"
    PUBLICADA = "publicada"
    PRIVADA = "privada"
    ANTIGUA = "antigua"


class Origen(enum.StrEnum):
    QR = "qr"
    WEB = "web"


def _enum(tipo: type[enum.StrEnum]) -> Enum:
    """Guarda el valor como texto con CHECK: agregar uno nuevo no exige alterar un tipo."""
    return Enum(
        tipo,
        values_callable=lambda e: [m.value for m in e],
        native_enum=False,
        create_constraint=True,
        name=tipo.__name__.lower(),
        length=20,
    )


FECHA = DateTime(timezone=True)


class Usuario(Base):
    __tablename__ = "usuarios"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    clerk_id: Mapped[str] = mapped_column(String(64), unique=True)
    correo: Mapped[str] = mapped_column(String(255))
    nombre: Mapped[str] = mapped_column(String(160))
    # Vacío: se registró, pero el super admin todavía no le asigna un rol
    rol: Mapped[Rol | None] = mapped_column(_enum(Rol))
    activo: Mapped[bool] = mapped_column(default=True)
    creado_en: Mapped[datetime] = mapped_column(FECHA, default=ahora)


class Especie(Base):
    __tablename__ = "especies"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    # Va impreso en el QR: no cambia nunca, aunque cambie el nombre de la especie
    codigo: Mapped[str] = mapped_column(String(12), unique=True)
    creada_en: Mapped[datetime] = mapped_column(FECHA, default=ahora)
    eliminada_en: Mapped[datetime | None] = mapped_column(FECHA, index=True)

    versiones: Mapped[list["EspecieVersion"]] = relationship(
        back_populates="especie",
        order_by="EspecieVersion.numero.desc()",
        cascade="all, delete-orphan",
    )


class EspecieVersion(Base):
    __tablename__ = "especie_versiones"
    __table_args__ = (
        UniqueConstraint("especie_id", "numero"),
        # La base garantiza que haya una sola versión visible y un solo borrador por ficha
        Index(
            "una_vigente_por_especie",
            "especie_id",
            unique=True,
            postgresql_where=text("estado IN ('publicada', 'privada')"),
        ),
        Index(
            "un_borrador_por_especie",
            "especie_id",
            unique=True,
            postgresql_where=text("estado = 'borrador'"),
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    especie_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("especies.id", ondelete="CASCADE"))
    numero: Mapped[int]
    estado: Mapped[Estado] = mapped_column(_enum(Estado), default=Estado.BORRADOR, index=True)

    categoria: Mapped[str] = mapped_column(String(80), index=True)
    especie_nombre: Mapped[str] = mapped_column("especie", String(160))
    nombre_comun: Mapped[str] = mapped_column(String(160))
    nombre_cientifico: Mapped[str] = mapped_column(String(160))
    medidas: Mapped[str] = mapped_column(Text, default="")
    estado_conservacion: Mapped[str] = mapped_column(String(80), default="")
    area_distribucion: Mapped[str] = mapped_column(Text, default="")
    autor: Mapped[str] = mapped_column(String(160), default="")

    # Clasificación taxonómica, de lo general a lo particular
    reino: Mapped[str] = mapped_column(String(80), default="", server_default="")
    filo: Mapped[str] = mapped_column(String(80), default="", server_default="")
    clase: Mapped[str] = mapped_column(String(80), default="", server_default="")
    orden: Mapped[str] = mapped_column(String(80), default="", server_default="")
    familia: Mapped[str] = mapped_column(String(80), default="", server_default="")
    genero: Mapped[str] = mapped_column(String(80), default="", server_default="")

    # Ubicación en el museo y datos de colecta del ejemplar
    sala: Mapped[str] = mapped_column(String(80), default="", server_default="")
    vitrina: Mapped[str] = mapped_column(String(80), default="", server_default="")
    numero_catalogo: Mapped[str] = mapped_column(String(80), default="", server_default="")
    fecha_colecta: Mapped[str] = mapped_column(String(10), default="", server_default="")
    lugar_colecta: Mapped[str] = mapped_column(Text, default="", server_default="")
    colector: Mapped[str] = mapped_column(String(160), default="", server_default="")

    resumen_sencillo: Mapped[str] = mapped_column(Text, default="", server_default="")
    nombre_comun_en: Mapped[str] = mapped_column(String(160), default="", server_default="")
    resumen_sencillo_en: Mapped[str] = mapped_column(Text, default="", server_default="")
    area_distribucion_en: Mapped[str] = mapped_column(Text, default="", server_default="")

    creada_por: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("usuarios.id"))
    creada_en: Mapped[datetime] = mapped_column(FECHA, default=ahora)
    modificada_por: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("usuarios.id"))
    modificada_en: Mapped[datetime] = mapped_column(FECHA, default=ahora)

    especie: Mapped[Especie] = relationship(back_populates="versiones")
    imagenes: Mapped[list["VersionImagen"]] = relationship(
        order_by="VersionImagen.orden", cascade="all, delete-orphan"
    )


class Imagen(Base):
    """Un archivo en Cloudinary. Varias versiones de la misma ficha pueden compartirlo."""

    __tablename__ = "especie_imagenes"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    especie_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("especies.id", ondelete="CASCADE"), index=True
    )
    public_id: Mapped[str] = mapped_column(String(255), unique=True)
    url: Mapped[str] = mapped_column(Text)
    creada_en: Mapped[datetime] = mapped_column(FECHA, default=ahora)


class VersionImagen(Base):
    __tablename__ = "especie_version_imagenes"
    __table_args__ = (CheckConstraint("orden BETWEEN 1 AND 3", name="maximo_tres_imagenes"),)

    version_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("especie_versiones.id", ondelete="CASCADE"), primary_key=True
    )
    # 1 es la principal; 2 y 3, las secundarias
    orden: Mapped[int] = mapped_column(primary_key=True)
    imagen_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("especie_imagenes.id", ondelete="CASCADE")
    )

    imagen: Mapped[Imagen] = relationship()


class Auditoria(Base):
    """Una fila por campo cambiado. Sin llave a la ficha: debe sobrevivir a su borrado."""

    __tablename__ = "auditoria"
    __table_args__ = (Index("auditoria_por_entidad", "entidad", "entidad_id"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    fecha: Mapped[datetime] = mapped_column(FECHA, default=ahora, index=True)
    # Vacío: lo hizo el sistema (por ejemplo, la purga diaria)
    usuario_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("usuarios.id"), index=True)
    entidad: Mapped[str] = mapped_column(String(20))
    entidad_id: Mapped[uuid.UUID]
    etiqueta: Mapped[str] = mapped_column(String(255))
    accion: Mapped[str] = mapped_column(String(30))
    campo: Mapped[str | None] = mapped_column(String(40))
    valor_anterior: Mapped[str | None] = mapped_column(Text)
    valor_nuevo: Mapped[str | None] = mapped_column(Text)

    usuario: Mapped[Usuario | None] = relationship()


class FotoGaleria(Base):
    """Fotos del museo que aparecen en la portada del catálogo."""

    __tablename__ = "fotos_galeria"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    posicion: Mapped[int]
    public_id: Mapped[str] = mapped_column(String(255), unique=True)
    url: Mapped[str] = mapped_column(Text)
    creada_en: Mapped[datetime] = mapped_column(FECHA, default=ahora)


class Recorrido(Base):
    """Ruta por varias fichas del museo, con preguntas opcionales."""

    __tablename__ = "recorridos"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    # Va en el QR de la entrada: no cambia nunca
    codigo: Mapped[str] = mapped_column(String(12), unique=True)
    nombre: Mapped[str] = mapped_column(String(120))
    descripcion: Mapped[str] = mapped_column(Text, default="")
    nombre_en: Mapped[str] = mapped_column(String(120), default="", server_default="")
    descripcion_en: Mapped[str] = mapped_column(Text, default="", server_default="")
    publicado: Mapped[bool] = mapped_column(default=False)
    creado_en: Mapped[datetime] = mapped_column(FECHA, default=ahora)

    paradas: Mapped[list["Parada"]] = relationship(
        order_by="Parada.posicion", cascade="all, delete-orphan"
    )


class Parada(Base):
    __tablename__ = "recorrido_paradas"

    recorrido_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("recorridos.id", ondelete="CASCADE"), primary_key=True
    )
    posicion: Mapped[int] = mapped_column(primary_key=True)
    especie_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("especies.id", ondelete="CASCADE"), index=True
    )
    # Sin pregunta, la parada solo muestra la especie
    pregunta: Mapped[str] = mapped_column(Text, default="")
    opciones: Mapped[list[str]] = mapped_column(JSON, default=list)
    correcta: Mapped[int | None]
    explicacion: Mapped[str] = mapped_column(Text, default="")
    pregunta_en: Mapped[str] = mapped_column(Text, default="", server_default="")
    opciones_en: Mapped[list[str]] = mapped_column(JSON, default=list, server_default="[]")
    explicacion_en: Mapped[str] = mapped_column(Text, default="", server_default="")

    especie: Mapped[Especie] = relationship()


class EventoRecorrido(Base):
    """Alguien empezó o terminó un recorrido. No guarda quién."""

    __tablename__ = "recorrido_eventos"

    id: Mapped[int] = mapped_column(primary_key=True)
    recorrido_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("recorridos.id", ondelete="CASCADE"), index=True
    )
    termino: Mapped[bool]
    visitante: Mapped[str] = mapped_column(String(64), default="", server_default="")
    fecha: Mapped[datetime] = mapped_column(FECHA, default=ahora, index=True)


class Descarga(Base):
    """Descargas públicas recientes, solo para limitarlas. Se borran cada día."""

    __tablename__ = "descargas"
    __table_args__ = (Index("descargas_por_visitante", "visitante", "fecha"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    visitante: Mapped[str] = mapped_column(String(64))
    fecha: Mapped[datetime] = mapped_column(FECHA, default=ahora)


class Visita(Base):
    """Cada apertura de una ficha. No guarda datos de quien la visita, solo un resumen diario."""

    __tablename__ = "visitas"
    __table_args__ = (Index("visitas_por_especie_y_fecha", "especie_id", "fecha"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    especie_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("especies.id", ondelete="CASCADE"))
    origen: Mapped[Origen] = mapped_column(_enum(Origen))
    visitante: Mapped[str] = mapped_column(String(64), default="", server_default="", index=True)
    fecha: Mapped[datetime] = mapped_column(FECHA, default=ahora, index=True)
