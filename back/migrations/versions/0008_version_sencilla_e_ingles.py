"""versión sencilla y textos en inglés"""

import sqlalchemy as sa
from alembic import op

revision = "0008"
down_revision = "0007"
branch_labels = None
depends_on = None

COLUMNAS = {
    "resumen_sencillo": sa.Text(),
    "nombre_comun_en": sa.String(160),
    "resumen_sencillo_en": sa.Text(),
    "area_distribucion_en": sa.Text(),
}


def upgrade() -> None:
    for nombre, tipo in COLUMNAS.items():
        columna = sa.Column(nombre, tipo, server_default="", nullable=False)
        op.add_column("especie_versiones", columna)


def downgrade() -> None:
    for nombre in COLUMNAS:
        op.drop_column("especie_versiones", nombre)
