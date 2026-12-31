from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_config
from app.routers import administracion, fichas, galeria, publico, recorridos

config = get_config()
local = config.entorno == "desarrollo"

app = FastAPI(
    title="Museo de Ciencias Naturales José Celestino Mutis · Universidad de Pamplona",
    docs_url="/docs" if local else None,
    redoc_url=None,
    openapi_url="/openapi.json" if local else None,
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=config.origenes,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
    allow_headers=["Authorization", "Content-Type"],
    expose_headers=["Content-Disposition"],
)
for modulo in (publico, fichas, recorridos, galeria, administracion):
    app.include_router(modulo.router, prefix="/api/v1")
