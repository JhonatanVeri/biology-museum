"use client";

import { useEffect } from "react";
import { api } from "@/lib/api";
import type { Origen } from "@/lib/tipos";

/** Cuenta la visita una vez por pestaña, para que recargar la página no infle el conteo. */
export function RegistrarVisita({ codigo, origen }: { codigo: string; origen: Origen }) {
  useEffect(() => {
    const clave = `visita:${codigo}:${origen}`;
    try {
      if (sessionStorage.getItem(clave)) return;
      sessionStorage.setItem(clave, "1");
    } catch {
      // Navegación privada sin almacenamiento: se cuenta igual
    }
    api(`/publico/fichas/${codigo}/visitas`, { metodo: "POST", cuerpo: { origen } }).catch(() => {});
  }, [codigo, origen]);
  return null;
}
