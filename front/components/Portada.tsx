"use client";

import Image from "next/image";
import { useEffect, useState } from "react";

const CADA_MS = 6000;

/** Foto del museo a todo el ancho detrás de la portada. Si hay varias, se van fundiendo. */
export function Portada({ fotos }: { fotos: string[] }) {
  const [paso, setPaso] = useState(0);
  const total = fotos.length;

  useEffect(() => {
    if (total < 2 || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const reloj = setInterval(() => setPaso((p) => p + 1), CADA_MS);
    return () => clearInterval(reloj);
  }, [total]);

  if (total === 0) return null;
  const actual = paso % total;
  // La siguiente se carga oculta, para que el cambio no muestre un hueco
  const montadas = new Set([(actual + total - 1) % total, actual, (actual + 1) % total]);

  return (
    <div className="absolute inset-0" aria-hidden>
      {[...montadas].map((n) => (
        <Image
          key={fotos[n]}
          src={fotos[n]}
          alt=""
          fill
          crossOrigin="anonymous"
          sizes="100vw"
          preload={n === 0}
          className={`object-cover transition-opacity duration-1000 ${n === actual ? "" : "opacity-0"}`}
        />
      ))}
      {/* Oscurece lo justo para que el texto se lea sobre cualquier foto */}
      <span className="absolute inset-0 bg-linear-to-t from-azul-oscuro via-azul-oscuro/56 to-azul-oscuro/8" />
    </div>
  );
}
