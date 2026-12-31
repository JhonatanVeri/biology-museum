import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { Descargas } from "@/components/Descargas";
import { Escuchar } from "@/components/Escuchar";
import { Galeria } from "@/components/Galeria";
import { MapaDistribucion } from "@/components/MapaDistribucion";
import { MarcoPublico } from "@/components/MarcoPublico";
import { RegistrarVisita } from "@/components/RegistrarVisita";
import { api, ErrorApi } from "@/lib/api";
import { alCompartir } from "@/lib/compartir";
import { fecha } from "@/lib/fechas";
import { ubicacion } from "@/lib/museo";
import { clasificacion } from "@/lib/taxonomia";
import type { FichaPublica } from "@/lib/tipos";

const buscarFicha = cache(async (codigo: string) => {
  try {
    return await api<FichaPublica>(`/publico/fichas/${encodeURIComponent(codigo)}`, {
      revalidar: 60,
    });
  } catch (e) {
    if (e instanceof ErrorApi && e.estado === 404) notFound();
    throw e;
  }
});

type Props = PageProps<"/fichas/[codigo]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const f = await buscarFicha((await params).codigo);
  return alCompartir(f.nombre_comun, `${f.nombre_cientifico}. ${f.categoria}.`, f.imagenes[0]?.url);
}

export default async function Ficha({ params, searchParams }: Props) {
  const f = await buscarFicha((await params).codigo);
  const origen = (await searchParams).o === "qr" ? "qr" : "web";
  const datos = [
    ["En el museo", ubicacion(f.sala, f.vitrina)],
    ["Categoría", f.categoria],
    ["Especie", f.especie_nombre],
    ["Clasificación", clasificacion(f)],
    ["Medidas", f.medidas],
    ["Estado de conservación", f.estado_conservacion],
    ["Área de distribución", f.area_distribucion],
    ["Autor", f.autor],
    ["Número de catálogo", f.numero_catalogo],
    ["Fecha de colecta", f.fecha_colecta],
    ["Lugar de colecta", f.lugar_colecta],
    ["Colector", f.colector],
  ].filter(([, valor]) => valor);

  const audio = [
    `${f.nombre_comun}.`,
    `Nombre científico: ${f.nombre_cientifico}.`,
    ...datos.filter(([nombre]) => nombre !== "Especie").map(([nombre, v]) => `${nombre}: ${v}.`),
  ];

  return (
    <MarcoPublico>
      <RegistrarVisita codigo={f.codigo} origen={origen} />
      <article className="mx-auto max-w-6xl px-4 pt-8 sm:px-6">
        <Link
          href="/"
          className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-azul hover:underline"
        >
          <ArrowLeft size={16} aria-hidden /> Todas las especies
        </Link>
        <div className="mt-4 grid items-start gap-8 lg:grid-cols-[1.2fr_1fr]">
          <Galeria imagenes={f.imagenes} nombre={f.nombre_comun} />
          <div className="tarjeta overflow-hidden">
            <header className="border-l-8 border-rojo p-6 sm:p-8">
              <h1 className="text-2xl font-bold text-balance text-azul sm:text-3xl">{f.nombre_comun}</h1>
              <p className="mt-2 mb-6 text-lg italic text-tenue">{f.nombre_cientifico}</p>
              <Escuchar textos={audio} />
            </header>
            <dl className="border-t border-borde px-6 sm:px-8">
              {datos.map(([nombre, valor]) => (
                <div
                  key={nombre}
                  className="grid gap-2 border-b border-borde py-4 last:border-0 sm:grid-cols-[12rem_1fr]"
                >
                  <dt className="text-sm font-semibold text-biologia">{nombre}</dt>
                  <dd className="whitespace-pre-line">{valor}</dd>
                </div>
              ))}
            </dl>
            <div className="border-t border-borde px-6 py-4 sm:px-8">
              <Descargas ruta={`/publico/fichas/${f.codigo}`} formatos={["pdf", "imagen"]} />
            </div>
            <p className="bg-fondo px-6 py-4 text-xs text-tenue sm:px-8">
              Ficha {f.codigo}, versión {f.version}. Actualizada el {fecha(f.actualizada_en)}.
            </p>
          </div>
        </div>
        <MapaDistribucion nombre={f.nombre_cientifico} />
      </article>
    </MarcoPublico>
  );
}
