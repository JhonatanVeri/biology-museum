// Copia de lo que el visitante ya vio. Con internet siempre manda la red.
// Cada clase tiene su propia caché, para que las fotos no desalojen los archivos de las páginas.
const TOPES = { "museo-v2-fijos": 200, "museo-v2-paginas": 60, "museo-v2-fotos": 60 };
const PRIVADO = /^\/(panel|ingresar)/;

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((nombres) => Promise.all(nombres.filter((n) => !TOPES[n]).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

/** Dónde se guarda: las páginas públicas, sus archivos y las fotos. La API, nunca. */
function cacheDe(url) {
  if (url.origin === self.location.origin) {
    if (PRIVADO.test(url.pathname) || url.searchParams.has("_rsc")) return null;
    if (url.pathname.startsWith("/_next/static/") || url.pathname === "/escudo.png") {
      return "museo-v2-fijos";
    }
    return /^\/($|fichas\/|recorridos|glosario)/.test(url.pathname) ? "museo-v2-paginas" : null;
  }
  return url.hostname === "res.cloudinary.com" ? "museo-v2-fotos" : null;
}

async function guardar(peticion, respuesta) {
  const url = new URL(typeof peticion === "string" ? peticion : peticion.url);
  const nombre = cacheDe(url);
  if (!nombre) return;
  const cache = await caches.open(nombre);
  // Lo que el museo retiró no debe seguir abriendo sin internet
  if (respuesta.status === 404) {
    await cache.delete(peticion, { ignoreSearch: true, ignoreVary: true });
    return;
  }
  if (!respuesta.ok) return;
  await cache.put(peticion, respuesta);
  const claves = await cache.keys();
  await Promise.all(claves.slice(0, -TOPES[nombre]).map((c) => cache.delete(c)));
}

const SIN_COPIA = `<!doctype html><html lang="es"><meta charset="utf-8">
<meta name="viewport" content="width=device-width"><title>Sin internet · Offline</title>
<body style="font-family:system-ui;padding:2rem;text-align:center">
<h1>Sin internet</h1><p>Esta página no se había abierto antes. Vuelve a intentarlo con señal.</p>
<div lang="en"><h2>Offline</h2><p>This page had not been opened before. Try again with signal.</p></div>`;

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
  const nombre = cacheDe(new URL(e.request.url));
  if (!nombre) return;
  if (nombre !== "museo-v2-paginas") e.respondWith(primeroLaCopia(e));
  else if (e.request.mode === "navigate") e.respondWith(paginaDeRed(e));
});

self.addEventListener("message", (e) => {
  const urls = Array.isArray(e.data?.guardar) ? e.data.guardar : [];
  e.waitUntil(
    Promise.all(
      urls.map(async (direccion) => {
        const url = new URL(direccion, self.location.origin);
        if (!cacheDe(url) || (await caches.match(url.href, { ignoreVary: true }))) return;
        await fetch(url.href)
          .then((respuesta) => guardar(url.href, respuesta))
          .catch(() => {});
      }),
    ),
  );
});
