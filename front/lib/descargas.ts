import { pedir } from "./api";

export function guardarArchivo(archivo: Blob, nombre: string) {
  const url = URL.createObjectURL(archivo);
  const enlace = document.createElement("a");
  enlace.href = url;
  enlace.download = nombre;
  enlace.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** El nombre del archivo lo pone la API. */
export async function descargar(ruta: string, token?: string | null) {
  const respuesta = await pedir(ruta, { token });
  const encabezado = respuesta.headers.get("Content-Disposition") ?? "";
  const nombre = /filename="([^"]+)"/.exec(encabezado)?.[1] ?? "ficha";
  guardarArchivo(await respuesta.blob(), nombre);
}
