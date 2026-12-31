const MAXIMO_MB = 10;

type Firma = { folder: string; timestamp: number; firma: string; api_key: string; cloud_name: string };

/** Sube una foto directo a Cloudinary, con un permiso firmado por la API. */
export async function subirFoto(archivo: File, pedirFirma: () => Promise<Firma>) {
  if (archivo.size > MAXIMO_MB * 1024 * 1024) {
    throw new Error(`La foto pesa más de ${MAXIMO_MB} MB.`);
  }
  const firma = await pedirFirma();
  const datos = new FormData();
  datos.set("file", archivo);
  datos.set("folder", firma.folder);
  datos.set("timestamp", String(firma.timestamp));
  datos.set("signature", firma.firma);
  datos.set("api_key", firma.api_key);
  const respuesta = await fetch(
    `https://api.cloudinary.com/v1_1/${firma.cloud_name}/image/upload`,
    { method: "POST", body: datos },
  );
  if (!respuesta.ok) throw new Error("Cloudinary no aceptó la foto. Prueba con otra.");
  const { public_id, secure_url } = await respuesta.json();
  return { public_id: public_id as string, url: secure_url as string };
}
