"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { EditorRecorrido } from "@/components/panel/EditorRecorrido";
import { Cargando, Falla } from "@/components/panel/piezas";
import { useApi } from "@/components/panel/sesion";
import type { RecorridoAdmin } from "@/lib/tipos";

export default function Recorrido() {
  const { id } = useParams<{ id: string }>();
  const nuevo = id === "nuevo";
  const llamar = useApi();
  const { data, error } = useQuery({
    queryKey: ["recorrido", id],
    queryFn: () => llamar<RecorridoAdmin>(`/recorridos/${id}`),
    enabled: !nuevo,
    // Una actualización en segundo plano no debe pisar lo que se está editando
    refetchOnWindowFocus: false,
  });
  return (
    <div className="max-w-6xl">
      <Link
        href="/panel/recorridos"
        className="con-icono inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-azul hover:underline"
      >
        <ArrowLeft size={16} aria-hidden /> Recorridos
      </Link>
      <Falla error={error} />
      {nuevo || data ? <EditorRecorrido key={id} inicial={data} /> : !error && <Cargando />}
    </div>
  );
}
