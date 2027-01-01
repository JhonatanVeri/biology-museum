import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { api } from "@/lib/api";
import { SITIO } from "@/lib/sitio";
import type { FichaResumen, Pagina, RecorridoResumen } from "@/lib/tipos";

const POR_PAGINA = 60;

// La lista cambia poco: se reutiliza una hora para no recorrer el catálogo en cada visita
const UNA_HORA = { revalidar: 3600 };

async function todasLasFichas(): Promise<FichaResumen[]> {
  const fichas: FichaResumen[] = [];
  for (let pagina = 1; pagina <= 100; pagina++) {
    const r = await api<Pagina<FichaResumen>>(
      `/publico/fichas?pagina=${pagina}&por_pagina=${POR_PAGINA}`,
      UNA_HORA,
    );
    fichas.push(...r.fichas);
    if (fichas.length >= r.total || r.fichas.length === 0) break;
  }
  return fichas;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Se arma al pedirlo: al compilar no hay API a la que preguntar
  await connection();
  const [fichas, recorridos] = await Promise.all([
    todasLasFichas(),
    api<RecorridoResumen[]>("/publico/recorridos", UNA_HORA),
  ]);
  return [
    { url: SITIO },
    { url: `${SITIO}/recorridos` },
    { url: `${SITIO}/glosario` },
    ...fichas.map((f) => ({ url: `${SITIO}/fichas/${f.codigo}`, lastModified: f.actualizada_en })),
    ...recorridos.map((r) => ({ url: `${SITIO}/recorridos/${r.codigo}` })),
  ];
}
