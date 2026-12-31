"use client";

import { useRouter } from "next/navigation";
import { createContext, useContext } from "react";
import { GALLETA_IDIOMA, type Idioma, TEXTOS } from "@/lib/idioma";

const Contexto = createContext<Idioma>("es");

export function ProveedorIdioma({ idioma, children }: { idioma: Idioma; children: React.ReactNode }) {
  return <Contexto.Provider value={idioma}>{children}</Contexto.Provider>;
}

export function useIdioma() {
  const idioma = useContext(Contexto);
  return { idioma, t: TEXTOS[idioma] };
}

export function CambiarIdioma() {
  const router = useRouter();
  const { idioma, t } = useIdioma();

  function cambiar() {
    const otro = idioma === "es" ? "en" : "es";
    document.cookie = `${GALLETA_IDIOMA}=${otro}; path=/; max-age=31536000; samesite=lax`;
    router.refresh();
  }

  return (
    <button
      onClick={cambiar}
      lang={idioma === "es" ? "en" : "es"}
      aria-label={t.otroIdiomaEtiqueta}
      className="flex min-h-11 items-center px-2 text-tenue hover:text-rojo"
    >
      {t.otroIdioma}
    </button>
  );
}
