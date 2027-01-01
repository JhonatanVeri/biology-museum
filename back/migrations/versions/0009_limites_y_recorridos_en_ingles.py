"""límites de uso y recorridos en inglés"""

import sqlalchemy as sa
from alembic import op

revision = "0009"
down_revision = "0008"
branch_labels = None
depends_on = None

TEXTOS = (
    ("recorridos", "nombre_en", sa.String(120)),
    ("recorridos", "descripcion_en", sa.Text()),
    ("recorrido_paradas", "pregunta_en", sa.Text()),
    ("recorrido_paradas", "explicacion_en", sa.Text()),
    ("recorrido_eventos", "visitante", sa.String(64)),
)


def upgrade() -> None:
    for tabla, nombre, tipo in TEXTOS:
        op.add_column(tabla, sa.Column(nombre, tipo, server_default="", nullable=False))
    columna = sa.Column("opciones_en", sa.JSON(), server_default="[]", nullable=False)
    op.add_column("recorrido_paradas", columna)
    op.create_table(
        "descargas",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("visitante", sa.String(64), nullable=False),
        sa.Column("fecha", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("descargas_por_visitante", "descargas", ["visitante", "fecha"])


def downgrade() -> None:
    op.drop_table("descargas")
    op.drop_column("recorrido_paradas", "opciones_en")
    for tabla, nombre, _ in TEXTOS:
        op.drop_column(tabla, nombre)
