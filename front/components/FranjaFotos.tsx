"use client";

import Image from "next/image";
import { useEffect, useState } from "react";

const MARCOS = 4;
const CADA_MS = 6000;

/** Fotos del museo en marcos inclinados. Si hay más de cuatro, van rotando. */
export function FranjaFotos({ fotos }: { fotos: string[] }) {
  const [paso, setPaso] = useState(0);
  const rota = fotos.length > MARCOS;

  useEffect(() => {
    if (!rota || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const reloj = setInterval(() => setPaso((p) => p + 1), CADA_MS);
    return () => clearInterval(reloj);
  }, [rota]);

  if (fotos.length === 0) return null;
  return (
    <div className="flex h-32 sm:h-44 lg:h-56" aria-hidden>
      {fotos.slice(0, MARCOS).map((_, marco) => {
        const actual = (marco + paso) % fotos.length;
        // La siguiente se carga oculta, para que el cambio no muestre un hueco
        const montadas = rota
          ? [(actual + fotos.length - 1) % fotos.length, actual, (actual + 1) % fotos.length]
          : [actual];
        return (
          <div
            key={marco}
            className="relative -ml-[4%] flex-1 overflow-hidden bg-white/10 first:ml-0 [clip-path:polygon(22%_0,100%_0,78%_100%,0_100%)]"
          >
            {montadas.map((n) => (
              <Image
                key={n}
                src={fotos[n]}
                alt=""
                fill
                sizes="(min-width: 1024px) 180px, 30vw"
                className={`object-cover transition-opacity duration-1000 ${n === actual ? "" : "opacity-0"}`}
              />
            ))}
          </div>
        );
      })}
    </div>
  );
}
