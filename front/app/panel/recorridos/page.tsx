"use client";

import { useQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import Link from "next/link";
import { Cargando, Etiqueta, Falla, Mensaje, Titulo } from "@/components/panel/piezas";
import { useApi } from "@/components/panel/sesion";
import type { RecorridoAdmin } from "@/lib/tipos";

export default function Recorridos() {
  const llamar = useApi();
  const { data, error } = useQuery({
    queryKey: ["recorridos"],
    queryFn: () => llamar<RecorridoAdmin[]>("/recorridos"),
  });
  return (
    <>
      <Titulo
        accion={
          <Link href="/panel/recorridos/nuevo" className="boton boton-rojo">
            <Plus size={18} aria-hidden /> Nuevo recorrido
          </Link>
        }
      >
        Recorridos
      </Titulo>
      <p className="-mt-4 mb-5 max-w-2xl text-sm text-tenue">
        Rutas por varias especies, con preguntas para los visitantes.
      </p>
      <Falla error={error} />
      {!data ? (
        !error && <Cargando />
      ) : data.length === 0 ? (
        <Mensaje>Aún no hay recorridos. Crea el primero, por ejemplo «Aves del páramo».</Mensaje>
      ) : (
        <ul className="tarjeta divide-y divide-borde overflow-hidden">
          {data.map((r) => {
            const ocultas = r.paradas.filter((p) => !p.visible).length;
            return (
              <li key={r.id} className="flex flex-wrap items-center gap-4 p-4 hover:bg-fondo">
                <span className="min-w-48 flex-1">
                  <Link href={`/panel/recorridos/${r.id}`} className="font-bold hover:text-rojo">
                    {r.nombre}
                  </Link>
                  <span className="block text-sm text-tenue">
                    {r.paradas.length === 1 ? "1 parada" : `${r.paradas.length} paradas`}
                    {ocultas > 0 && `, ${ocultas} sin publicar`}
                  </span>
                </span>
                <Etiqueta estado={r.publicado ? "publicada" : "borrador"} />
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
