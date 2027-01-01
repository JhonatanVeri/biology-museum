# Museo de Ciencias Naturales José Celestino Mutis · Universidad de Pamplona

Fichas taxonómicas del museo: catálogo público, códigos QR y panel de administración.

| Carpeta | Qué es | Dónde se publica |
| --- | --- | --- |
| `front/` | Next.js 16, Tailwind 4, Clerk | Vercel |
| `back/` | FastAPI, SQLAlchemy 2, Alembic | Vercel (otro proyecto) |
| Base de datos | PostgreSQL 16 | Neon |
| Fotos | Cloudinary | Cloudinary |

## Empezar

Necesitas Docker.

```bash
cp .env.example .env
docker compose up --build
```

En otra terminal, carga tres fichas de ejemplo:

```bash
docker compose exec back python -m app.cli ejemplos
```

- Sitio: <http://localhost:3000>
- API y su documentación: <http://localhost:8000/docs>

Para empezar de cero: `docker compose down -v`.

### Activar el panel

1. Crea una aplicación en [Clerk](https://dashboard.clerk.com) y copia sus claves al `.env`.
2. Para subir fotos, agrega también las de Cloudinary.
3. Reinicia con `docker compose up`, entra a <http://localhost:3000/panel> y regístrate.
4. Nombra al primer super admin:

   ```bash
   docker compose exec back python -m app.cli super-admin tu-correo@unipamplona.edu.co
   ```

Las demás cuentas las aprueba el super admin desde **Usuarios**.

## Roles

| | Visitante | Admin | Super admin |
| --- | --- | --- | --- |
| Ver fichas publicadas | Sí | Sí | Sí |
| Crear, editar, publicar y eliminar fichas | | Sí | |
| Fotos de la portada | | | Sí |
| Descargar en PDF e imagen | Publicadas | Todas | Publicadas |
| Descargar en Word y Excel | | Sí | |
| Estadísticas de visitas | | Sí | |
| Auditoría | | La propia | La de todos |
| Usuarios, sesiones y estado del sistema | | | Sí |

La API revisa los permisos en cada petición; ocultar un botón en el front no cuenta como seguridad.

## Cómo funcionan las fichas

- Cada ficha (`especies`) tiene versiones (`especie_versiones`). Solo una está vigente, sea publicada
  o privada, y puede haber un borrador a la vez. La base de datos lo garantiza.
- Al publicar una versión, la anterior queda como antigua. Volver atrás es publicar la antigua.
- Las versiones comparten fotos. Cambiar o quitar una foto afecta solo a esa versión.
- Las fichas eliminadas pasan 30 días en la papelera. Una tarea diaria las borra después, con sus fotos.
- El código de la ficha no cambia nunca: es el que va en el QR impreso, que abre
  `/fichas/CODIGO?o=qr`. El `?o=qr` separa esas visitas de las de la web.

## Cargar fichas desde Excel

En Fichas > Datos se descarga la plantilla y se sube llena, con hasta 1000 especies por archivo. Primero
se muestra qué filas sirven y cuáles tienen problemas; al confirmar, las buenas entran como borrador. Las
especies que ya existen con el mismo nombre científico se omiten, así que volver a subir un archivo
corregido no duplica nada. Las fotos se agregan después, ficha por ficha.

## Recorridos

Los admins arman rutas por varias especies, con una pregunta opcional en cada parada. Cada recorrido tiene
su QR para la entrada del museo y se sigue sin cuenta. Si una ficha deja de estar publicada, su parada
se salta sola.

## Visitas y buscadores

La búsqueda ignora tildes. De una misma conexión se cuentan hasta 40 visitas por ficha y 400 en total
cada hora; no se guarda la IP. El catálogo público reutiliza las respuestas hasta un minuto, así que un
cambio puede tardar eso en verse. El mapa del sitio está en `/sitemap.xml`.

## El ejemplar en el museo

Cada ficha puede decir en qué sala y vitrina está (los recorridos la muestran) y los datos de colecta.
El lugar de colecta solo se publica si el estado de conservación es «Preocupación menor» o «Casi
amenazada». La ficha ofrece un mapa de los registros de la especie en [GBIF](https://www.gbif.org), que
solo se carga al abrirlo.

## Público: inglés, texto sencillo y sin internet

El sitio público se puede ver en español o inglés. Cada ficha admite un texto «En palabras sencillas»
y nombre, texto y distribución en inglés; lo que falte se muestra en español. Las preguntas de los
recorridos y las descargas están solo en español. Hay un glosario en `/glosario`.

Las páginas ya visitadas se guardan en el dispositivo (`front/public/sw.js`) y abren sin internet.

## Datos abiertos

Desde Fichas > Datos se exporta un CSV con las fichas publicadas en [Darwin Core](https://dwc.tdwg.org/terms/),
el estándar de las colecciones biológicas. Cada fila es una especie (núcleo *Taxon*) y, si la ficha tiene número de catálogo, fecha y lugar de
colecta, incluye también esos datos del ejemplar.

## Trabajar en el código

- `main` está protegida: cada cambio va en una rama (`feat/…`, `fix/…`) y entra por PR.
- Commits en inglés con [Conventional Commits](https://www.conventionalcommits.org), sin coautores.

```bash
# Back: pruebas (necesitan la base de Docker encendida)
docker compose exec db createdb -U museo museo_pruebas    # solo la primera vez
cd back && python -m venv .venv && source .venv/bin/activate   # en Windows: .venv\Scripts\activate
pip install -r requirements-dev.txt
pytest && ruff check .

# Nueva migración, después de cambiar app/models.py
alembic revision --autogenerate -m "describe el cambio"

# Front
cd front && npm install
npm run lint && npm run tipos && npm run build
```

## Publicar

1. **Neon:** crea la base y guarda dos direcciones: la *pooled* y la directa.
2. **Vercel, back:** proyecto nuevo con carpeta raíz `back`. Variables de `back/.env.example`, con
   `ENTORNO=produccion`, la dirección *pooled* y la URL del front en `ORIGENES_PERMITIDOS` y
   `SITIO_URL`. Define el dominio definitivo antes de imprimir: los QR lo llevan dentro.
3. **Vercel, front:** otro proyecto con carpeta raíz `front`. Variables de `front/.env.example`, con la
   URL del back en `NEXT_PUBLIC_API_URL`.
4. **Migraciones:** en GitHub crea el secreto `DATABASE_URL_DIRECTA` y la variable `DESPLIEGUE=si`.
   Desde ahí, cada cambio en `main` actualiza la base.
5. **Orden del despliegue:** para que el código nuevo no corra contra la base vieja, apaga en Vercel el
   despliegue automático de `main` y guarda los *Deploy Hooks* de los dos proyectos en el secreto
   `VERCEL_DEPLOY_HOOKS`, uno por línea. El CI los llama después de migrar.
6. **Descargas:** añade en el firewall de Vercel un límite por IP para `/api/v1/publico/*`.

En las vistas previas de los PR se ve el catálogo, pero el panel rechaza la sesión hasta que agregues
la dirección de la vista previa a `ORIGENES_PERMITIDOS`.

## Identidad visual

Los colores están en `front/app/globals.css`. Falta confirmar:

- [ ] `--color-biologia`: es provisional, va el color del logo del programa.
- [ ] `--color-azul`: el código exacto del azul institucional.
- [ ] Logo de Biología y del museo. Al guardarlos como `back/app/assets/biologia.png` y `museo.png`
      aparecen solos en el encabezado de las descargas.

## Qué falta

- [ ] Confirmar con el museo los campos exactos de la ficha
