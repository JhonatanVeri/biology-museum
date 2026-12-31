// Copia de lo que el visitante ya vio. Con internet siempre manda la red.
const CACHE = "museo-v1";
const MAXIMO = 200;
const PRIVADO = /^\/(panel|ingresar)/;

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((nombres) => Promise.all(nombres.filter((n) => n !== CACHE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

/** Qué se puede guardar: las páginas públicas, sus archivos y las fotos. Nunca la API. */
function tipo(url) {
  if (url.origin === self.location.origin) {
    if (PRIVADO.test(url.pathname) || url.searchParams.has("_rsc")) return null;
    if (url.pathname.startsWith("/_next/static/") || url.pathname === "/escudo.png") return "fijo";
    if (/^\/($|fichas\/|recorridos|glosario)/.test(url.pathname)) return "pagina";
    return null;
  }
  return url.hostname === "res.cloudinary.com" ? "fijo" : null;
}

async function guardar(peticion, respuesta) {
  // Las fotos de otro dominio llegan opacas: no se puede leer su estado, pero sirven igual
  if (!respuesta.ok && respuesta.type !== "opaque") return;
  const cache = await caches.open(CACHE);
  await cache.put(peticion, respuesta);
  const claves = await cache.keys();
  await Promise.all(claves.slice(0, -MAXIMO).map((c) => cache.delete(c)));
}

const SIN_COPIA = `<!doctype html><html lang="es"><meta charset="utf-8">
<meta name="viewport" content="width=device-width"><title>Sin internet</title>
<body style="font-family:system-ui;padding:2rem;text-align:center">
<h1>Sin internet</h1><p>Esta página no se había abierto antes. Vuelve a intentarlo con señal.</p>`;

async function paginaDeRed(evento) {
  try {
    const respuesta = await fetch(evento.request);
    evento.waitUntil(guardar(evento.request, respuesta.clone()));
    return respuesta;
  } catch {
    // Sin importar el ?o=qr con el que se abrió la primera vez
    const copia =
      (await caches.match(evento.request)) ??
      (new URL(evento.request.url).pathname.startsWith("/fichas/")
        ? await caches.match(evento.request, { ignoreSearch: true, ignoreVary: true })
        : undefined);
    return (
      copia ?? new Response(SIN_COPIA, { headers: { "Content-Type": "text/html; charset=utf-8" } })
    );
  }
}

async function primeroLaCopia(evento) {
  const copia = await caches.match(evento.request, { ignoreVary: true });
  if (copia) return copia;
  const respuesta = await fetch(evento.request);
  evento.waitUntil(guardar(evento.request, respuesta.clone()));
  return respuesta;
}

self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || e.request.headers.has("RSC")) return;
  const clase = tipo(new URL(e.request.url));
  if (clase === "pagina" && e.request.mode === "navigate") e.respondWith(paginaDeRed(e));
  else if (clase === "fijo") e.respondWith(primeroLaCopia(e));
});

self.addEventListener("message", (e) => {
  const urls = Array.isArray(e.data?.guardar) ? e.data.guardar : [];
  e.waitUntil(
    Promise.all(
      urls.map(async (direccion) => {
        const url = new URL(direccion, self.location.origin);
        if (!tipo(url) || (await caches.match(url.href, { ignoreVary: true }))) return;
        const opciones = url.origin === self.location.origin ? {} : { mode: "no-cors" };
        await guardar(url.href, await fetch(url.href, opciones)).catch(() => {});
      }),
    ),
  );
});
