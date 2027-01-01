import os
from functools import lru_cache

from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Config(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str = "postgresql://museo:museo-local@localhost:5432/museo"
    entorno: str = "desarrollo"
    origenes_permitidos: str = "http://localhost:3000"

    # Dirección del catálogo que se imprime en los QR
    sitio_url: str = "http://localhost:3000"

    clerk_issuer: str = ""
    clerk_secret_key: str = ""

    cloudinary_cloud_name: str = ""
    cloudinary_api_key: str = ""
    cloudinary_api_secret: str = ""

    cron_secret: str = ""
    vercel_git_commit_sha: str = ""

    dias_para_restaurar: int = 30

    @model_validator(mode="after")
    def completa_en_produccion(self):
        """Sin esto, producción arrancaría en modo desarrollo sin que nadie lo note."""
        if os.environ.get("VERCEL_ENV") != "production":
            return self
        exigidas = ("clerk_issuer", "clerk_secret_key", "cron_secret")
        locales = ("database_url", "sitio_url", "origenes_permitidos")
        mal = [c for c in exigidas if not getattr(self, c)]
        mal += [c for c in locales if "localhost" in getattr(self, c)]
        if self.entorno == "desarrollo":
            mal.append("entorno")
        if mal:
            raise ValueError(f"Revisa las variables de producción: {', '.join(mal).upper()}")
        return self

    @property
    def url_sqlalchemy(self) -> str:
        """Neon entrega `postgresql://`; SQLAlchemy necesita saber que el driver es psycopg 3."""
        return self.database_url.replace("postgres://", "postgresql://", 1).replace(
            "postgresql://", "postgresql+psycopg://", 1
        )

    @property
    def origenes(self) -> list[str]:
        return [o.strip().rstrip("/") for o in self.origenes_permitidos.split(",") if o.strip()]

    @property
    def cloudinary_listo(self) -> bool:
        return all(
            (self.cloudinary_cloud_name, self.cloudinary_api_key, self.cloudinary_api_secret)
        )


@lru_cache
def get_config() -> Config:
    return Config()
