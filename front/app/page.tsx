import { Search } from "lucide-react";
import Link from "next/link";
import { Foto } from "@/components/Foto";
import { MarcoPublico } from "@/components/MarcoPublico";
import { Portada } from "@/components/Portada";
import { api } from "@/lib/api";
import { enIdioma, traducirValor } from "@/lib/idioma";
import { idiomaActual } from "@/lib/idioma-servidor";
import type { FichaResumen, Pagina } from "@/lib/tipos";

const POR_PAGINA = 24;

type Filtros = { buscar: string; categoria: string; pagina: number };

function enlace({ buscar, categoria, pagina }: Filtros) {
  const p = new URLSearchParams();
  if (buscar) p.set("buscar", buscar);
  if (categoria) p.set("categoria", categoria);
  if (pagina > 1) p.set("pagina", String(pagina));
  return p.size ? `/?${p}` : "/";
}

export default async function Catalogo({ searchParams }: PageProps<"/">) {
  const consulta = await searchParams;
  const texto = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
  const filtros: Filtros = {
    buscar: texto(consulta.buscar).slice(0, 100),
    categoria: texto(consulta.categoria).slice(0, 80),
    pagina: Math.max(1, Math.trunc(Number(texto(consulta.pagina))) || 1),
  };
  const p = new URLSearchParams({
    buscar: filtros.buscar,
    categoria: filtros.categoria,
    pagina: String(filtros.pagina),
    por_pagina: String(POR_PAGINA),
  });
  const { idioma, t } = await idiomaActual();
  const [{ total, fichas }, categorias, fotos] = await Promise.all([
    // Las búsquedas no se guardan: cada texto distinto ocuparía su propia copia
    api<Pagina<FichaResumen>>(`/publico/fichas?${p}`, { revalidar: filtros.buscar ? 0 : 60 }),
    api<string[]>("/publico/categorias", { revalidar: 60 }),
    // Las fotos son un adorno: si fallan, el catálogo se ve igual
    api<string[]>("/publico/galeria", { revalidar: 60 }).catch(() => []),
  ]);
  const paginas = Math.ceil(total / POR_PAGINA);

  return (
    <MarcoPublico>
      <section className="relative isolate flex min-h-96 items-end overflow-hidden bg-azul pb-24 pt-16 text-white sm:min-h-128">
        <div className="absolute inset-0 -z-10">
          <span className="absolute inset-0 bg-[radial-gradient(48rem_32rem_at_80%_0%,rgb(43_99_80/0.6),transparent_70%)]" />
          <Portada fotos={fotos} />
        </div>
        <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
          <h1 className="max-w-3xl text-3xl font-bold tracking-tight text-balance sm:text-5xl">
            {t.titulo}
          </h1>
          <p className="mt-4 max-w-xl text-base text-white/88 sm:text-lg">
            {t.entrada}
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="vidrio relative -mt-12 rounded-3xl p-4 sm:p-6">
          <form action="/" role="search" className="flex gap-2">
            {filtros.categoria && <input type="hidden" name="categoria" value={filtros.categoria} />}
            <label className="sr-only" htmlFor="buscar">
              {t.buscarEtiqueta}
            </label>
            <input
              id="buscar"
              name="buscar"
              type="search"
              key={filtros.buscar}
              defaultValue={filtros.buscar}
              placeholder={t.buscarEjemplo}
              className="campo"
            />
            <button className="boton boton-rojo">
              <Search size={18} aria-hidden />
              <span className="max-sm:sr-only">{t.buscar}</span>
            </button>
          </form>
          {categorias.length > 0 && (
            <nav aria-label={t.categorias} className="mt-4 flex flex-wrap gap-2">
              {["", ...categorias].map((c) => (
                <Link
                  key={c}
                  href={enlace({ ...filtros, categoria: c, pagina: 1 })}
                  aria-current={c === filtros.categoria ? "true" : undefined}
                  className="inline-flex min-h-10 items-center rounded-full border border-borde bg-white px-4 text-sm font-medium hover:border-biologia aria-[current]:border-biologia aria-[current]:bg-biologia aria-[current]:text-white"
                >
                  {c ? traducirValor(c, idioma) : t.todas}
                </Link>
              ))}
            </nav>
          )}
        </div>

        <p className="mb-6 mt-12 text-sm font-semibold text-tenue" role="status">
          {total} {total === 1 ? t.una : t.varias}
          {filtros.buscar && ` ${t.para} «${filtros.buscar}»`}
        </p>

        {fichas.length === 0 ? (
          <div className="tarjeta p-12 text-center">
            <p className="font-semibold">
              {filtros.buscar || filtros.categoria ? t.sinResultados : t.sinFichas}
            </p>
            {(filtros.buscar || filtros.categoria) && (
              <Link href="/" className="boton boton-claro mt-4">
                {t.verTodas}
              </Link>
            )}
          </div>
        ) : (
          <ul className="grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-3">
            {fichas.map((f, i) => (
              <li key={f.codigo}>
                <Link
                  href={`/fichas/${f.codigo}`}
                  className="tarjeta group block h-full overflow-hidden transition-shadow hover:shadow-lg"
                >
                  <span className="relative block aspect-[4/3]">
                    <Foto
                      url={f.imagenes[0]?.url}
                      alt=""
                      tamanos="(min-width: 1024px) 360px, 50vw"
                      prioridad={i < 2}
                    />
                    <span className="vidrio-foto absolute bottom-2 left-2 rounded-full px-4 py-1 text-xs font-semibold">
                      {traducirValor(f.categoria, idioma)}
                    </span>
                  </span>
                  <span className="block p-4 sm:p-6">
                    <span className="block text-base font-bold text-azul group-hover:text-rojo sm:text-lg">
                      {enIdioma(idioma, f.nombre_comun, f.nombre_comun_en)}
                    </span>
                    <i className="mt-1 block text-sm text-tenue">{f.nombre_cientifico}</i>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}

        {paginas > 1 && (
          <nav aria-label={t.paginas} className="mt-8 flex items-center justify-center gap-4 text-sm">
            {filtros.pagina > 1 && (
              <Link
                className="boton boton-claro"
                href={enlace({ ...filtros, pagina: filtros.pagina - 1 })}
              >
                {t.anterior}
              </Link>
            )}
            <span>
              {t.pagina} {filtros.pagina} {t.de} {paginas}
            </span>
            {filtros.pagina < paginas && (
              <Link
                className="boton boton-claro"
                href={enlace({ ...filtros, pagina: filtros.pagina + 1 })}
              >
                {t.siguiente}
              </Link>
            )}
          </nav>
        )}
      </div>
    </MarcoPublico>
  );
}
