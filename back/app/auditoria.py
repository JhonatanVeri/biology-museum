import uuid

from sqlalchemy.orm import Session

from app.models import Auditoria, Usuario


def registrar(
    db: Session,
    usuario: Usuario | None,
    entidad: str,
    entidad_id: uuid.UUID,
    etiqueta: str,
    accion: str,
    cambios: dict[str, tuple[object, object]] | None = None,
) -> None:
    """Agrega la auditoría a la transacción del cambio: se guardan los dos o ninguno.

    En segundo plano no sirve, porque Vercel puede congelar la función al enviar la respuesta.
    """
    campos = cambios or {None: (None, None)}
    for campo, (antes, despues) in campos.items():
        db.add(
            Auditoria(
                usuario_id=usuario.id if usuario else None,
                entidad=entidad,
                entidad_id=entidad_id,
                etiqueta=etiqueta[:255],
                accion=accion,
                campo=campo,
                valor_anterior=None if antes is None else str(antes),
                valor_nuevo=None if despues is None else str(despues),
            )
        )
