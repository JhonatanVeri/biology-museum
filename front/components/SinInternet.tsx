"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

/** Guarda lo que se va viendo, para que siga disponible donde la señal falla. */
export function SinInternet() {
  const ruta = usePathname();

  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    const reloj = setTimeout(async () => {
      try {
        await navigator.serviceWorker.register("/sw.js");
        const { active } = await navigator.serviceWorker.ready;
        // La primera visita cargó antes de que existiera quien la guardara
        const usados = performance.getEntriesByType("resource").map((r) => r.name);
        active?.postMessage({ guardar: [location.href, ...usados] });
      } catch {
        // Sin almacenamiento, el sitio funciona igual con internet
      }
    }, 1500);
    return () => clearTimeout(reloj);
  }, [ruta]);

  return null;
}
