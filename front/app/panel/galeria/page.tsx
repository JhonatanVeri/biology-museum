"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, ImagePlus, Trash2 } from "lucide-react";
import { Foto } from "@/components/Foto";
import { Cargando, Falla, Mensaje, Titulo } from "@/components/panel/piezas";
import { useApi } from "@/components/panel/sesion";
import { MAXIMO_FOTOS_PORTADA as MAXIMO } from "@/lib/museo";
import { subirFoto } from "@/lib/subir";
import type { FotoGaleria } from "@/lib/tipos";

export default function Galeria() {
  const llamar = useApi();
  const cache = useQueryClient();
  const actualizar = (fotos: FotoGaleria[]) => cache.setQueryData(["galeria"], fotos);
  const { data, error } = useQuery({
    queryKey: ["galeria"],
    queryFn: () => llamar<FotoGaleria[]>("/galeria"),
  });
  const agregar = useMutation({
    mutationFn: async (archivo: File) => {
      const foto = await subirFoto(archivo, () => llamar("/galeria/firma", "POST"));
      return llamar<FotoGaleria[]>("/galeria", "POST", foto);
    },
    onSuccess: actualizar,
  });
  const ordenar = useMutation({
    mutationFn: (ids: string[]) => llamar<FotoGaleria[]>("/galeria/orden", "PUT", { ids }),
    onSuccess: actualizar,
  });
  const quitar = useMutation({
    mutationFn: (id: string) => llamar<FotoGaleria[]>(`/galeria/${id}`, "DELETE"),
    onSuccess: actualizar,
  });
  const ocupado = agregar.isPending || ordenar.isPending || quitar.isPending;
  const lleno = (data?.length ?? 0) >= MAXIMO;

  function mover(desde: number, hacia: number) {
    const ids = data!.map((f) => f.id);
    [ids[desde], ids[hacia]] = [ids[hacia], ids[desde]];
    ordenar.mutate(ids);
  }

  return (
    <>
      <Titulo
        accion={
          <label
            className={`boton boton-rojo focus-within:outline-3 focus-within:outline-azul ${ocupado || lleno || !data ? "opacity-50" : "cursor-pointer"}`}
          >
            <ImagePlus size={18} aria-hidden /> {agregar.isPending ? "Subiendo…" : "Agregar foto"}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              disabled={ocupado || lleno || !data}
              onChange={(e) => {
                const archivo = e.target.files?.[0];
                e.target.value = "";
                if (archivo) agregar.mutate(archivo);
              }}
            />
          </label>
        }
      >
        Galería de la portada
      </Titulo>
      <p className="-mt-4 mb-5 max-w-2xl text-sm text-tenue">
        Estas fotos aparecen en la portada del catálogo. Se ven cuatro a la vez y, si hay más, van
        rotando. Máximo {MAXIMO}.
      </p>
      <Falla error={error ?? agregar.error ?? ordenar.error ?? quitar.error} />
      {!data ? (
        !error && <Cargando />
      ) : data.length === 0 ? (
        <Mensaje>Aún no hay fotos. La portada se ve sin galería.</Mensaje>
      ) : (
        <ol className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {data.map((f, n) => (
            <li key={f.id} className="tarjeta overflow-hidden">
              <div className="relative aspect-[4/3]">
                <Foto url={f.url} alt={`Foto ${n + 1}`} tamanos="(min-width: 640px) 320px, 100vw" />
              </div>
              <div className="flex items-center gap-2 p-3">
                <b className="flex-1 text-sm">Foto {n + 1}</b>
                <button
                  className="boton boton-claro solo-icono px-3"
                  aria-label={`Mover la foto ${n + 1} antes`}
                  disabled={ocupado || n === 0}
                  onClick={() => mover(n, n - 1)}
                >
                  <ArrowLeft size={16} aria-hidden />
                </button>
                <button
                  className="boton boton-claro solo-icono px-3"
                  aria-label={`Mover la foto ${n + 1} después`}
                  disabled={ocupado || n === data.length - 1}
                  onClick={() => mover(n, n + 1)}
                >
                  <ArrowRight size={16} aria-hidden />
                </button>
                <button
                  className="boton boton-claro solo-icono px-3 text-rojo"
                  aria-label={`Quitar la foto ${n + 1}`}
                  disabled={ocupado}
                  onClick={() => {
                    if (confirm("¿Quitar esta foto? No se puede deshacer.")) quitar.mutate(f.id);
                  }}
                >
                  <Trash2 size={16} aria-hidden />
                </button>
              </div>
            </li>
          ))}
        </ol>
      )}
    </>
  );
}
