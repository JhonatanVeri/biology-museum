"""galeria de la portada: la tabla deja de llamarse como el inicio de sesion"""

from alembic import op

revision = "0003"
down_revision = "0002"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.rename_table("fotos_ingreso", "fotos_galeria")


def downgrade() -> None:
    op.rename_table("fotos_galeria", "fotos_ingreso")
