"""límite de visitas"""

import sqlalchemy as sa
from alembic import op

revision = "0006"
down_revision = "0005"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "visitas", sa.Column("visitante", sa.String(length=64), server_default="", nullable=False)
    )
    op.create_index("ix_visitas_visitante", "visitas", ["visitante"])


def downgrade() -> None:
    op.drop_index("ix_visitas_visitante", table_name="visitas")
    op.drop_column("visitas", "visitante")
