import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { MarcoPublico } from "@/components/MarcoPublico";
import { SeguirRecorrido } from "@/components/SeguirRecorrido";
import { api, ErrorApi } from "@/lib/api";
import type { RecorridoPublico } from "@/lib/tipos";

const buscar = cache(async (codigo: string) => {
  try {
    return await api<RecorridoPublico>(`/publico/recorridos/${encodeURIComponent(codigo)}`);
  } catch (e) {
    if (e instanceof ErrorApi && e.estado === 404) notFound();
    throw e;
  }
});

type Props = PageProps<"/recorridos/[codigo]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const r = await buscar((await params).codigo);
  return { title: r.nombre, description: r.descripcion || `Recorrido «${r.nombre}».` };
}

export default async function Recorrido({ params }: Props) {
  return (
    <MarcoPublico>
      <SeguirRecorrido recorrido={await buscar((await params).codigo)} />
    </MarcoPublico>
  );
}
