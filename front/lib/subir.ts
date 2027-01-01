const MAXIMO_MB = 10;

const LADO_MAXIMO = 3000;

/**
 * Redibuja la foto para quitarle los metadatos: la de un celular lleva las coordenadas GPS, y el
 * original queda público en Cloudinary.
 */
export async function sinMetadatos(archivo: File): Promise<Blob> {
  const ilegible = () => new Error("No pudimos leer la foto. Prueba con otra.");
  const foto = await createImageBitmap(archivo, { imageOrientation: "from-image" }).catch(() => {
    throw ilegible();
  });
  const escala = Math.min(1, LADO_MAXIMO / Math.max(foto.width, foto.height));
  const lienzo = document.createElement("canvas");
  lienzo.width = Math.round(foto.width * escala);
  lienzo.height = Math.round(foto.height * escala);
  lienzo.getContext("2d")!.drawImage(foto, 0, 0, lienzo.width, lienzo.height);
  foto.close();
  return new Promise((listo, falla) =>
    lienzo.toBlob((b) => (b ? listo(b) : falla(ilegible())), archivo.type, 0.92),
  );
}

type Firma = {
  allowed_formats: string;
  folder: string;
  timestamp: number;
  firma: string;
  api_key: string;
  cloud_name: string;
};

/** Sube una foto directo a Cloudinary, con un permiso firmado por la API. */
export async function subirFoto(archivo: File, pedirFirma: () => Promise<Firma>) {
  if (archivo.size > MAXIMO_MB * 1024 * 1024) {
    throw new Error(`La foto pesa más de ${MAXIMO_MB} MB.`);
  }
  const limpia = await sinMetadatos(archivo);
  const firma = await pedirFirma();
  const datos = new FormData();
  datos.set("file", limpia, archivo.name);
  datos.set("allowed_formats", firma.allowed_formats);
  datos.set("folder", firma.folder);
  datos.set("timestamp", String(firma.timestamp));
  datos.set("signature", firma.firma);
  datos.set("api_key", firma.api_key);
  const respuesta = await fetch(
    `https://api.cloudinary.com/v1_1/${firma.cloud_name}/image/upload`,
    { method: "POST", body: datos },
  ).catch(() => {
    throw new Error("Se cortó la conexión al subir la foto. Intenta de nuevo.");
  });
  if (!respuesta.ok) throw new Error("Cloudinary no aceptó la foto. Prueba con otra.");
  const { public_id, secure_url } = await respuesta.json();
  return { public_id: public_id as string, url: secure_url as string };
}
