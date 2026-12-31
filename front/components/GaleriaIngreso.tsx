"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import estilos from "./ingreso.module.css";

const MARCOS = 4;
const CADA_MS = 6000;

/** Cuatro fotos inclinadas. Si hay más, cada marco pasa a la siguiente cada pocos segundos. */
export function GaleriaIngreso({ fotos }: { fotos: string[] }) {
  const [paso, setPaso] = useState(0);
  const rota = fotos.length > MARCOS;

  useEffect(() => {
    if (!rota || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const reloj = setInterval(() => setPaso((p) => p + 1), CADA_MS);
    return () => clearInterval(reloj);
  }, [rota]);

  if (fotos.length === 0) return null;
  return (
    <div className={estilos.tira} aria-hidden>
      {Array.from({ length: MARCOS }, (_, marco) => {
        const actual = (marco + paso) % fotos.length;
        // La siguiente se carga oculta, para que el cambio no muestre un hueco
        const montadas = rota
          ? [(actual + fotos.length - 1) % fotos.length, actual, (actual + 1) % fotos.length]
          : [actual];
        return (
          <div key={marco} className={estilos.marco}>
            {montadas.map((n) => (
              <Image
                key={n}
                src={fotos[n]}
                alt=""
                fill
                sizes="(min-width: 1000px) 440px, 1px"
                data-visible={n === actual}
                className={`object-cover ${estilos.foto}`}
              />
            ))}
          </div>
        );
      })}
    </div>
  );
}
