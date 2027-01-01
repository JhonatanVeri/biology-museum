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
import { enIdioma, traducirValor } from "@/lib/idioma";
import { idiomaActual } from "@/lib/idioma-servidor";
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
  const { idioma, t } = await idiomaActual();
  const nombre = enIdioma(idioma, f.nombre_comun, f.nombre_comun_en);
  const resumen = enIdioma(idioma, f.resumen_sencillo, f.resumen_sencillo_en);
  const origen = (await searchParams).o === "qr" ? "qr" : "web";
  const datos = [
    [t.enElMuseo, ubicacion(f.sala, f.vitrina, idioma)],
    [t.categoria, traducirValor(f.categoria, idioma)],
    [t.especie, f.especie_nombre],
    [t.clasificacion, clasificacion(f, idioma)],
    [t.medidas, f.medidas],
    [t.conservacion, traducirValor(f.estado_conservacion, idioma)],
    [t.distribucion, enIdioma(idioma, f.area_distribucion, f.area_distribucion_en)],
    [t.autor, f.autor],
    [t.catalogo, f.numero_catalogo],
    [t.fechaColecta, f.fecha_colecta],
    [t.lugarColecta, f.lugar_colecta],
    [t.colector, f.colector],
  ].filter(([, valor]) => valor);

  const audio = [
    `${nombre}.`,
    `${t.nombreCientifico}: ${f.nombre_cientifico}.`,
    ...(resumen ? [resumen] : []),
    ...datos.filter(([rotulo]) => rotulo !== t.especie).map(([rotulo, v]) => `${rotulo}: ${v}.`),
  ];

  return (
    <MarcoPublico>
      <RegistrarVisita codigo={f.codigo} origen={origen} />
      <article className="mx-auto max-w-6xl px-4 pt-8 sm:px-6">
        <Link
          href="/"
          className="con-icono inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-azul hover:underline"
        >
          <ArrowLeft size={16} aria-hidden /> {t.todasLasEspecies}
        </Link>
        <div className="mt-4 grid items-start gap-8 lg:grid-cols-[1.2fr_1fr]">
          <Galeria imagenes={f.imagenes} nombre={nombre} />
          <div className="tarjeta overflow-hidden">
            <header className="border-l-8 border-rojo p-6 sm:p-8">
              <h1 className="text-2xl font-bold text-balance text-azul sm:text-3xl">{nombre}</h1>
              <p className="mt-2 mb-6 text-lg italic text-tenue">{f.nombre_cientifico}</p>
              <Escuchar textos={audio} />
            </header>
            {resumen && (
              <section className="border-t border-borde bg-fondo px-6 py-6 sm:px-8">
                <h2 className="text-sm font-semibold text-biologia">{t.sencillo}</h2>
                <p className="mt-2 whitespace-pre-line text-lg">{resumen}</p>
              </section>
            )}
            <dl className="border-t border-borde px-6 sm:px-8">
              {datos.map(([rotulo, valor]) => (
                <div
                  key={rotulo}
                  className="grid gap-2 border-b border-borde py-4 last:border-0 sm:grid-cols-[12rem_1fr]"
                >
                  <dt className="text-sm font-semibold text-biologia">{rotulo}</dt>
                  <dd className="whitespace-pre-line">{valor}</dd>
                </div>
              ))}
            </dl>
            <div className="border-t border-borde px-6 py-4 sm:px-8">
              <Descargas
                ruta={`/publico/fichas/${f.codigo}`}
                formatos={["pdf", "imagen"]}
                version={f.actualizada_en}
              />
            </div>
            <p className="bg-fondo px-6 py-4 text-xs text-tenue sm:px-8">
              {t.ficha} {f.codigo}, {t.version} {f.version}. {t.actualizada}{" "}
              {fecha(f.actualizada_en, idioma)}.
            </p>
          </div>
        </div>
        <MapaDistribucion nombre={f.nombre_cientifico} />
      </article>
    </MarcoPublico>
  );
}
