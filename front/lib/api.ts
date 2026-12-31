const PUBLICA = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";
// Dentro de Docker, el servidor de Next llega a la API por otro nombre que el navegador
const BASE = typeof window === "undefined" ? (process.env.API_URL_INTERNA ?? PUBLICA) : PUBLICA;

export class ErrorApi extends Error {
  constructor(
    public estado: number,
    mensaje: string,
  ) {
    super(mensaje);
  }
}

type Opciones = { metodo?: string; cuerpo?: unknown; token?: string | null };

export async function api<T>(ruta: string, { metodo, cuerpo, token }: Opciones = {}): Promise<T> {
  const encabezados: Record<string, string> = {};
  if (cuerpo !== undefined) encabezados["Content-Type"] = "application/json";
  if (token) encabezados.Authorization = `Bearer ${token}`;
  let respuesta: Response;
  try {
    respuesta = await fetch(`${BASE}/api/v1${ruta}`, {
      method: metodo ?? "GET",
      headers: encabezados,
      body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
      cache: "no-store",
    });
  } catch {
    throw new ErrorApi(0, "No se pudo conectar con el servidor. Intenta de nuevo.");
  }
  if (respuesta.status === 204) return undefined as T;
  const datos = await respuesta.json().catch(() => null);
  if (!respuesta.ok) {
    const detalle = datos?.detail;
    const mensaje =
      typeof detalle === "string"
        ? detalle
        : respuesta.status === 422
          ? "Revisa los campos: hay datos inválidos."
          : "Algo falló en el servidor. Intenta de nuevo.";
    throw new ErrorApi(respuesta.status, mensaje);
  }
  return datos as T;
}
