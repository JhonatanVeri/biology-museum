from alembic import context
from sqlalchemy import create_engine, pool

import app.models  # noqa: F401  (registra las tablas)
from app.config import get_config
from app.db import Base

motor = create_engine(get_config().url_sqlalchemy, poolclass=pool.NullPool)
with motor.connect() as conexion:
    context.configure(connection=conexion, target_metadata=Base.metadata)
    with context.begin_transaction():
        context.run_migrations()
