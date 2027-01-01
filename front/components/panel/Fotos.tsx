"use client";

import { useMutation } from "@tanstack/react-query";
import { ImagePlus, Trash2 } from "lucide-react";
import { Foto } from "@/components/Foto";
import { subirFoto } from "@/lib/subir";
import type { FichaAdmin, Imagen, Version } from "@/lib/tipos";
import { Falla } from "./piezas";
import { useApi } from "./sesion";

type Props = { ruta: string; version: Version; alCambiar: (f: FichaAdmin) => void };

export function Fotos({ ruta, version, alCambiar }: Props) {
  const llamar = useApi();
  const subir = useMutation({
    mutationFn: async ({ orden, archivo }: { orden: number; archivo: File }) => {
      const foto = await subirFoto(archivo, () => llamar("/fichas/imagenes/firma", "POST"));
      return llamar<FichaAdmin>(`${ruta}/imagenes`, "PUT", { orden, ...foto });
    },
    onSuccess: alCambiar,
  });
  const quitar = useMutation({
    mutationFn: (orden: number) => llamar<FichaAdmin>(`${ruta}/imagenes/${orden}`, "DELETE"),
    onSuccess: alCambiar,
  });
  const ocupado = subir.isPending || quitar.isPending;
  const editable = version.estado !== "antigua";
  const hayPrincipal = version.imagenes.some((i) => i.orden === 1);
  const sePuedeQuitar = (i: Imagen) =>
    i.orden > 1 || (version.imagenes.length === 1 && version.estado !== "publicada");

  return (
    <section className="tarjeta p-5">
      <h2 className="font-bold">Fotografías</h2>
      <p className="text-sm text-tenue">
        Una principal y hasta dos secundarias. Los cambios solo afectan a esta versión.
      </p>
      <Falla error={subir.error ?? quitar.error} />
      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
        {[1, 2, 3].map((orden) => {
          const imagen = version.imagenes.find((i) => i.orden === orden);
          const nombre = orden === 1 ? "Principal" : `Secundaria ${orden - 1}`;
          const cargando = subir.isPending && subir.variables.orden === orden;
          const habilitado = editable && !ocupado && (orden === 1 || hayPrincipal);
          return (
            <div key={orden}>
              <div className="relative aspect-[4/3] overflow-hidden rounded-lg border border-borde">
                <Foto url={imagen?.url} alt={nombre} tamanos="260px" />
              </div>
              <p className="mt-2 text-sm font-semibold">{nombre}</p>
              {editable && (
                <div className="mt-1 flex gap-2">
                  <label
                    className={`boton boton-claro flex-1 focus-within:outline-3 focus-within:outline-azul ${habilitado ? "cursor-pointer" : "opacity-50"}`}
                  >
                    <ImagePlus size={16} aria-hidden />
                    {cargando ? "Subiendo…" : imagen ? "Cambiar" : "Subir"}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="sr-only"
                      aria-label={`Subir foto: ${nombre}`}
                      disabled={!habilitado}
                      onChange={(e) => {
                        const archivo = e.target.files?.[0];
                        e.target.value = "";
                        if (archivo) subir.mutate({ orden, archivo });
                      }}
                    />
                  </label>
                  {imagen && sePuedeQuitar(imagen) && (
                    <button
                      className="boton boton-claro solo-icono"
                      aria-label={`Quitar foto: ${nombre}`}
                      disabled={ocupado}
                      onClick={() => quitar.mutate(orden)}
                    >
                      <Trash2 size={16} aria-hidden />
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
