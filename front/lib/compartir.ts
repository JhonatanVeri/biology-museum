import type { Metadata } from "next";
import cargador from "./cloudinary";
import { MUSEO } from "./museo";

/** Título, texto y foto que se ven al pegar el enlace en WhatsApp o en redes. */
export function alCompartir(titulo: string, descripcion: string, foto?: string | null): Metadata {
  const imagen = foto ? cargador({ src: foto, width: 1200 }) : "/escudo.png";
  return {
    title: titulo,
    description: descripcion,
    openGraph: {
      title: titulo,
      description: descripcion,
      siteName: MUSEO,
      locale: "es_CO",
      images: [imagen],
    },
  };
}
