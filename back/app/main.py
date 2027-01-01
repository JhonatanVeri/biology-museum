from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.config import get_config
from app.documentos import INSTITUCION, MUSEO
from app.routers import administracion, fichas, galeria, publico, recorridos

config = get_config()
local = config.entorno == "desarrollo"

app = FastAPI(
    title=f"{MUSEO} · {INSTITUCION}",
    docs_url="/docs" if local else None,
    redoc_url=None,
    openapi_url="/openapi.json" if local else None,
)


@app.middleware("http")
async def sin_nulos(peticion: Request, seguir):
    """La base no admite el byte nulo: en la dirección daría un error 500."""
    # La ruta llega ya decodificada y la consulta, no
    if "\x00" in peticion.scope["path"] or b"%00" in peticion.scope["query_string"]:
        return JSONResponse({"detail": "Dirección no válida"}, status_code=400)
    return await seguir(peticion)


# Va después para envolver a la anterior: sus respuestas también llevan las cabeceras
app.add_middleware(
    CORSMiddleware,
    allow_origins=config.origenes,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
    allow_headers=["Authorization", "Content-Type"],
    expose_headers=["Content-Disposition"],
)
for modulo in (publico, fichas, recorridos, galeria, administracion):
    app.include_router(modulo.router, prefix="/api/v1")
