"use client";

import { useSyncExternalStore } from "react";
import { GALLETA_IDIOMA, TEXTOS } from "@/lib/idioma";

const sinCambios = () => () => {};
const enIngles = () => document.cookie.includes(`${GALLETA_IDIOMA}=en`);

/** `retry` vuelve a pedir los datos al servidor; `reset` solo redibujaría el mismo error. */
export default function Error({ retry }: { retry: () => void }) {
  const ingles = useSyncExternalStore(sinCambios, enIngles, () => false);
  const t = TEXTOS[ingles ? "en" : "es"];
  return (
    <main className="grid min-h-dvh place-items-center p-6 text-center">
      <div>
        <h1 className="text-2xl font-bold text-azul">{t.errorTitulo}</h1>
        <p className="mt-2 text-tenue">{t.errorTexto}</p>
        <button onClick={() => retry()} className="boton boton-rojo mt-6">
          {t.reintentar}
        </button>
      </div>
    </main>
  );
}
