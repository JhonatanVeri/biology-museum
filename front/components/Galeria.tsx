"use client";

import { X } from "lucide-react";
import Image from "next/image";
import { useRef, useState } from "react";
import type { Imagen } from "@/lib/tipos";
import { Foto } from "./Foto";
import { useIdioma } from "./Idioma";

export function Galeria({ imagenes, nombre }: { imagenes: Imagen[]; nombre: string }) {
  const [actual, setActual] = useState(0);
  const visor = useRef<HTMLDialogElement>(null);
  const foto = imagenes[actual];
  const { t } = useIdioma();

  if (!foto) {
    return (
      <div className="tarjeta relative aspect-[4/3] overflow-hidden">
        <Foto alt="" tamanos="" />
      </div>
    );
  }
  return (
    <div>
      <button
        onClick={() => visor.current?.showModal()}
        aria-label={`${t.ampliar} ${nombre}`}
        className="tarjeta relative block aspect-[4/3] w-full cursor-zoom-in overflow-hidden"
      >
        <Foto
          url={foto.url}
          alt={nombre}
          tamanos="(min-width: 1024px) 600px, 100vw"
          prioridad
          completa
        />
      </button>
      {imagenes.length > 1 && (
        <div className="mt-4 flex gap-4">
          {imagenes.map((i, n) => (
            <button
              key={i.orden}
              onClick={() => setActual(n)}
              aria-label={`${t.verFoto} ${n + 1}`}
              aria-pressed={n === actual}
              className="relative h-20 w-24 overflow-hidden rounded-lg border-2 border-transparent aria-pressed:border-rojo"
            >
              <Foto url={i.url} alt="" tamanos="96px" />
            </button>
          ))}
        </div>
      )}
      <dialog
        ref={visor}
        aria-label={nombre}
        onClick={() => visor.current?.close()}
        className="m-auto h-dvh max-h-none w-dvw max-w-none bg-transparent backdrop:bg-black/85"
      >
        <Image src={foto.url} alt={nombre} fill crossOrigin="anonymous" sizes="100vw" className="object-contain p-4" />
        <button
          aria-label={t.cerrar}
          className="absolute right-4 top-4 grid size-12 place-items-center rounded-full bg-white text-tinta"
        >
          <X aria-hidden />
        </button>
      </dialog>
    </div>
  );
}
