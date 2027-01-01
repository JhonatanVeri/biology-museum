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

type Problema = { loc?: (string | number)[]; msg?: string };

/** La API responde con un texto o, si un campo no es válido, con la lista de problemas. */
export function mensajeDeError(estado: number, detalle: unknown): string {
  if (typeof detalle === "string") return detalle;
  if (estado !== 422) return "Algo falló en el servidor. Intenta de nuevo.";
  const campos = (Array.isArray(detalle) ? (detalle as Problema[]) : []).map((p) => {
    const campo = String(p.loc?.findLast((x) => typeof x === "string") ?? "").replaceAll("_", " ");
    const motivo = p.msg?.startsWith("Value error, ") ? p.msg.slice(13) : "no es válido";
    return `${campo}: ${motivo}`;
  });
  return campos.length ? `Revisa ${campos.join(". ")}` : "Revisa los campos: hay datos inválidos.";
}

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
    throw new ErrorApi(respuesta.status, mensajeDeError(respuesta.status, detalle));
  }
  return respuesta;
}

export async function api<T>(ruta: string, opciones?: Opciones): Promise<T> {
  const respuesta = await pedir(ruta, opciones);
  return respuesta.status === 204 ? (undefined as T) : await respuesta.json();
}
