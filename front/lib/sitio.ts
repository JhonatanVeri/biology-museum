/** Dirección pública del sitio: la usan el mapa del sitio y las vistas previas al compartir. */
const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;

export const SITIO = (
  process.env.NEXT_PUBLIC_SITE_URL ?? (vercel ? `https://${vercel}` : "http://localhost:3000")
).replace(/\/$/, "");
