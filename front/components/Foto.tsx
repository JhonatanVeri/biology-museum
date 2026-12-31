import { ImageOff } from "lucide-react";
import Image from "next/image";

type Props = { url?: string; alt: string; tamanos: string; prioridad?: boolean };

/** Foto que llena su contenedor (que debe tener `relative`). */
export function Foto({ url, alt, tamanos, prioridad }: Props) {
  if (!url) {
    return (
      <span className="absolute inset-0 grid place-items-center bg-[#e3e7ec] text-tenue">
        <ImageOff className="size-1/3 max-h-8 max-w-8" role="img" aria-label="Sin fotografía" />
      </span>
    );
  }
  return (
    <Image src={url} alt={alt} fill sizes={tamanos} preload={prioridad} className="object-cover" />
  );
}
