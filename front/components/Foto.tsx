"use client";

import { ImageOff } from "lucide-react";
import Image from "next/image";
import { useIdioma } from "./Idioma";

type Props = {
  url?: string;
  alt: string;
  tamanos: string;
  prioridad?: boolean;
  /** Muestra la foto entera, con su propio color difuminado rellenando los bordes. */
  completa?: boolean;
};

/** Foto que llena su contenedor (que debe tener `relative`). */
export function Foto({ url, alt, tamanos, prioridad, completa }: Props) {
  const { t } = useIdioma();
  if (!url) {
    return (
      <span className="absolute inset-0 grid place-items-center bg-[#e3e7ec] text-tenue">
        <ImageOff className="size-1/3 max-h-8 max-w-8" role="img" aria-label={t.sinFoto} />
      </span>
    );
  }
  const foto = (
    <Image
      src={url}
      alt={alt}
      fill
      // Con CORS la copia sin internet puede guardarla sin inflar la cuota del teléfono
      crossOrigin="anonymous"
      sizes={tamanos}
      preload={prioridad}
      className={completa ? "object-contain" : "object-cover"}
    />
  );
  if (!completa) return foto;
  return (
    <span className="absolute inset-0 overflow-hidden bg-azul-oscuro">
      <Image
        src={url}
        alt=""
        aria-hidden
        fill
        crossOrigin="anonymous"
        sizes="160px"
        className="scale-125 object-cover opacity-72 blur-2xl"
      />
      {foto}
    </span>
  );
}
