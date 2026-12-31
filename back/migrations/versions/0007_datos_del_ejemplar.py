"""datos del ejemplar y su ubicación"""

import sqlalchemy as sa
from alembic import op

revision = "0007"
down_revision = "0006"
branch_labels = None
depends_on = None

COLUMNAS = {
    "sala": sa.String(80),
    "vitrina": sa.String(80),
    "numero_catalogo": sa.String(80),
    "fecha_colecta": sa.String(10),
    "lugar_colecta": sa.Text(),
    "colector": sa.String(160),
}


def upgrade() -> None:
    for nombre, tipo in COLUMNAS.items():
        columna = sa.Column(nombre, tipo, server_default="", nullable=False)
        op.add_column("especie_versiones", columna)


def downgrade() -> None:
    for nombre in COLUMNAS:
        op.drop_column("especie_versiones", nombre)
