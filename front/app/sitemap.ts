import type { MetadataRoute } from "next";
import { api } from "@/lib/api";
import { SITIO } from "@/lib/sitio";
import type { FichaPublica, Pagina, RecorridoResumen } from "@/lib/tipos";

// Se arma al pedirlo: al compilar no hay API a la que preguntar
export const dynamic = "force-dynamic";

const POR_PAGINA = 60;

async function todasLasFichas(): Promise<FichaPublica[]> {
  const fichas: FichaPublica[] = [];
  for (let pagina = 1; pagina <= 100; pagina++) {
    const r = await api<Pagina<FichaPublica>>(
      `/publico/fichas?pagina=${pagina}&por_pagina=${POR_PAGINA}`,
    );
    fichas.push(...r.fichas);
    if (fichas.length >= r.total || r.fichas.length === 0) break;
  }
  return fichas;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [fichas, recorridos] = await Promise.all([
    todasLasFichas(),
    api<RecorridoResumen[]>("/publico/recorridos"),
  ]);
  return [
    { url: SITIO },
    { url: `${SITIO}/recorridos` },
    { url: `${SITIO}/glosario` },
    ...fichas.map((f) => ({ url: `${SITIO}/fichas/${f.codigo}`, lastModified: f.actualizada_en })),
    ...recorridos.map((r) => ({ url: `${SITIO}/recorridos/${r.codigo}` })),
  ];
}
