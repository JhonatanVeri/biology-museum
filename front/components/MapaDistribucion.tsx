"use client";

import { useState } from "react";
import { useIdioma } from "./Idioma";

const BASE = "https://tile.gbif.org/4326/omt/0";
const CAPA = "https://api.gbif.org/v2/map/occurrence/density/0";

type Estado = "sin-pedir" | "cargando" | "sin-datos" | "error" | { clave: number };

/** Dónde se ha registrado la especie según GBIF. No se pide nada hasta que alguien lo abre. */
export function MapaDistribucion({ nombre }: { nombre: string }) {
  const [estado, setEstado] = useState<Estado>("sin-pedir");
  const { t } = useIdioma();

  async function cargar() {
    if (estado !== "sin-pedir" && estado !== "error") return;
    setEstado("cargando");
    try {
      const r = await fetch(
        `https://api.gbif.org/v1/species/match?name=${encodeURIComponent(nombre)}`,
      );
      if (!r.ok) throw new Error();
      const especie = await r.json();
      // Una coincidencia parecida mostraría el mapa de otra especie
      setEstado(especie.matchType === "EXACT" ? { clave: especie.usageKey } : "sin-datos");
    } catch {
      setEstado("error");
    }
  }

  return (
    <details className="tarjeta mt-8 overflow-hidden" onToggle={(e) => e.currentTarget.open && cargar()}>
      <summary className="flex min-h-14 cursor-pointer items-center px-6 font-bold text-azul">
        {t.mapa}
      </summary>
      <div className="border-t border-borde p-4 sm:p-6" role="status">
        {estado === "cargando" && <p className="text-tenue">{t.cargandoMapa}</p>}
        {estado === "sin-datos" && (
          <p className="text-tenue">{t.sinMapa}</p>
        )}
        {estado === "error" && (
          <p className="text-tenue">
            {t.mapaError}{" "}
            <button className="font-semibold text-azul underline" onClick={cargar}>
              {t.reintentar}
            </button>
          </p>
        )}
        {typeof estado === "object" && (
          <figure>
            <div
              className="grid grid-cols-2 overflow-hidden rounded-lg"
              role="img"
              aria-label={`${t.mapaDe} ${nombre}`}
            >
              {[0, 1].map((x) => (
                <span key={x} className="relative block aspect-square">
                  {[
                    `${BASE}/${x}/0@1x.png?style=gbif-geyser-en`,
                    `${CAPA}/${x}/0@1x.png?srs=EPSG:4326&taxonKey=${estado.clave}&style=classic.point`,
                  ].map((src) => (
                    // Son teselas de un mapa: el optimizador de imágenes no aplica
                    // eslint-disable-next-line @next/next/no-img-element
                    <img key={src} src={src} alt="" className="absolute inset-0 size-full" />
                  ))}
                </span>
              ))}
            </div>
            <figcaption className="mt-2 text-xs text-tenue">
              {t.registrosDe}{" "}
              <a
                href={`https://www.gbif.org/species/${estado.clave}`}
                target="_blank"
                rel="noreferrer"
                className="underline"
              >
                GBIF.org
              </a>
              . {t.creditosMapa}
            </figcaption>
          </figure>
        )}
      </div>
    </details>
  );
}
