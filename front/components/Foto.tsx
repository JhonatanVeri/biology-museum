import { ImageOff } from "lucide-react";
import Image from "next/image";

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
  if (!url) {
    return (
      <span className="absolute inset-0 grid place-items-center bg-[#e3e7ec] text-tenue">
        <ImageOff className="size-1/3 max-h-8 max-w-8" role="img" aria-label="Sin fotografía" />
      </span>
    );
  }
  const foto = (
    <Image
      src={url}
      alt={alt}
      fill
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
        sizes="160px"
        className="scale-125 object-cover opacity-72 blur-2xl"
      />
      {foto}
    </span>
  );
}
