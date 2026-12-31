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

type Opciones = {
  metodo?: string;
  cuerpo?: unknown;
  token?: string | null;
  /** Segundos que el servidor puede reutilizar la respuesta. Solo para datos públicos. */
  revalidar?: number;
};

/** Hace la petición y convierte cualquier falla en un mensaje para mostrar. */
export async function pedir(
  ruta: string,
  { metodo, cuerpo, token, revalidar }: Opciones = {},
): Promise<Response> {
  const encabezados: Record<string, string> = {};
  const archivo = cuerpo instanceof FormData;
  if (cuerpo !== undefined && !archivo) encabezados["Content-Type"] = "application/json";
  if (token) encabezados.Authorization = `Bearer ${token}`;
  let respuesta: Response;
  try {
    respuesta = await fetch(`${BASE}/api/v1${ruta}`, {
      method: metodo ?? "GET",
      headers: encabezados,
      body: cuerpo === undefined || archivo ? cuerpo : JSON.stringify(cuerpo),
      ...(revalidar && !token ? { next: { revalidate: revalidar } } : { cache: "no-store" }),
    });
  } catch {
    throw new ErrorApi(0, "No se pudo conectar con el servidor. Intenta de nuevo.");
  }
  if (!respuesta.ok) {
    const datos = await respuesta.json().catch(() => null);
    const detalle = datos?.detail;
    const mensaje =
      typeof detalle === "string"
        ? detalle
        : respuesta.status === 422
          ? "Revisa los campos: hay datos inválidos."
          : "Algo falló en el servidor. Intenta de nuevo.";
    throw new ErrorApi(respuesta.status, mensaje);
  }
  return respuesta;
}

export async function api<T>(ruta: string, opciones?: Opciones): Promise<T> {
  const respuesta = await pedir(ruta, opciones);
  return respuesta.status === 204 ? (undefined as T) : await respuesta.json();
}
