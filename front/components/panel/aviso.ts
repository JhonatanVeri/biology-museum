import { useEffect } from "react";

const PREGUNTA = "Hay cambios sin guardar. ¿Salir y descartarlos?";

/** Pide confirmación antes de salir: al cerrar, al seguir un enlace o en lo marcado `data-sale`. */
export function useAvisoSalida(sucio: boolean) {
  useEffect(() => {
    if (!sucio) return;
    const cerrar = (e: BeforeUnloadEvent) => e.preventDefault();
    const clic = (e: MouseEvent) => {
      const sale = (e.target as Element).closest("a[href]:not([target]), [data-sale]");
      if (sale && !confirm(PREGUNTA)) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    addEventListener("beforeunload", cerrar);
    document.addEventListener("click", clic, true);
    return () => {
      removeEventListener("beforeunload", cerrar);
      document.removeEventListener("click", clic, true);
    };
  }, [sucio]);
}
