"use client";

import { useAuth } from "@clerk/nextjs";
import { useMutation } from "@tanstack/react-query";
import { Download } from "lucide-react";
import { Importar } from "@/components/panel/Importar";
import { Falla, Titulo } from "@/components/panel/piezas";
import { descargar } from "@/lib/descargas";

export default function Datos() {
  const { getToken } = useAuth();
  const bajar = useMutation({
    mutationFn: async (ruta: string) => descargar(ruta, await getToken()),
  });
  return (
    <div className="max-w-3xl">
      <Titulo>Datos</Titulo>
      <Falla error={bajar.error} />
      <Importar plantilla={() => bajar.mutate("/fichas/plantilla")} />
      <section className="tarjeta mt-5 p-5">
        <h2 className="font-bold">Exportar en Darwin Core</h2>
        <p className="mt-1 text-sm text-tenue">
          Un archivo CSV con las fichas publicadas y su clasificación, en el estándar que usan las
          colecciones biológicas.
        </p>
        <button
          className="boton boton-claro mt-4"
          disabled={bajar.isPending}
          onClick={() => bajar.mutate("/fichas/darwin-core")}
        >
          <Download size={16} aria-hidden /> Descargar CSV
        </button>
      </section>
    </div>
  );
}
