"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { FormularioFicha } from "@/components/panel/FormularioFicha";
import { Falla, Titulo } from "@/components/panel/piezas";
import { useApi } from "@/components/panel/sesion";
import type { Contenido, FichaAdmin } from "@/lib/tipos";

export default function Nueva() {
  const llamar = useApi();
  const cache = useQueryClient();
  const router = useRouter();
  const crear = useMutation({
    mutationFn: (datos: Contenido) => llamar<FichaAdmin>("/fichas", "POST", datos),
    onSuccess: (ficha) => {
      cache.setQueryData(["ficha", ficha.id], ficha);
      cache.invalidateQueries({ queryKey: ["fichas"] });
      router.replace(`/panel/fichas/${ficha.id}`);
    },
  });
  return (
    <div className="max-w-4xl">
      <Titulo>Nueva ficha</Titulo>
      <p className="mb-5 text-tenue">
        Se guarda como borrador. Después podrás agregar las fotos y publicarla.
      </p>
      <Falla error={crear.error} />
      <FormularioFicha
        guardar={(datos) => crear.mutate(datos)}
        guardando={crear.isPending || crear.isSuccess}
        boton="Crear borrador"
      />
    </div>
  );
}
