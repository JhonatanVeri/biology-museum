import { Search } from "lucide-react";
import Link from "next/link";
import { Foto } from "@/components/Foto";
import { FranjaFotos } from "@/components/FranjaFotos";
import { MarcoPublico } from "@/components/MarcoPublico";
import { api } from "@/lib/api";
import type { FichaPublica, Pagina } from "@/lib/tipos";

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
  const [{ total, fichas }, categorias, fotos] = await Promise.all([
    api<Pagina<FichaPublica>>(`/publico/fichas?${p}`),
    api<string[]>("/publico/categorias"),
    // Las fotos son un adorno: si fallan, el catálogo se ve igual
    api<string[]>("/publico/galeria").catch(() => []),
  ]);
  const paginas = Math.ceil(total / POR_PAGINA);

  return (
    <MarcoPublico>
      <section className="bg-azul pb-20 pt-10 text-white sm:pt-14">
        <div className="mx-auto grid max-w-6xl items-center gap-8 px-4 sm:px-6 lg:grid-cols-2">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-balance sm:text-5xl">
              Las especies del museo, ficha por ficha
            </h1>
            <p className="mt-4 max-w-xl text-white/85">
              Busca una especie o escanea el código QR que encuentras junto a cada ejemplar.
            </p>
          </div>
          <FranjaFotos fotos={fotos} />
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="vidrio -mt-10 rounded-2xl p-4">
          <form action="/" role="search" className="flex gap-2">
            {filtros.categoria && <input type="hidden" name="categoria" value={filtros.categoria} />}
            <label className="sr-only" htmlFor="buscar">
              Buscar por nombre común o científico
            </label>
            <input
              id="buscar"
              name="buscar"
              type="search"
              key={filtros.buscar}
              defaultValue={filtros.buscar}
              placeholder="Nombre común o científico"
              className="campo"
            />
            <button className="boton boton-rojo">
              <Search size={18} aria-hidden />
              <span className="max-sm:sr-only">Buscar</span>
            </button>
          </form>
          {categorias.length > 0 && (
            <nav aria-label="Categorías" className="mt-3 flex flex-wrap gap-2">
              {["", ...categorias].map((c) => (
                <Link
                  key={c}
                  href={enlace({ ...filtros, categoria: c, pagina: 1 })}
                  aria-current={c === filtros.categoria ? "true" : undefined}
                  className="inline-flex min-h-10 items-center rounded-full border border-borde bg-white px-4 text-sm font-medium hover:border-biologia aria-[current]:border-biologia aria-[current]:bg-biologia aria-[current]:text-white"
                >
                  {c || "Todas"}
                </Link>
              ))}
            </nav>
          )}
        </div>

        <p className="mb-4 mt-8 text-sm text-tenue" role="status">
          {total === 1 ? "1 especie" : `${total} especies`}
          {filtros.buscar && ` para «${filtros.buscar}»`}
        </p>

        {fichas.length === 0 ? (
          <div className="tarjeta p-10 text-center">
            <p className="font-semibold">
              {filtros.buscar || filtros.categoria
                ? "Ninguna especie coincide con tu búsqueda."
                : "Todavía no hay fichas publicadas."}
            </p>
            {(filtros.buscar || filtros.categoria) && (
              <Link href="/" className="boton boton-claro mt-4">
                Ver todas las especies
              </Link>
            )}
          </div>
        ) : (
          <ul className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3">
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
                  </span>
                  <span className="block p-3 sm:p-5">
                    <span className="text-xs font-semibold text-biologia">{f.categoria}</span>
                    <span className="mt-1 block font-bold leading-snug group-hover:text-rojo sm:text-lg">
                      {f.nombre_comun}
                    </span>
                    <i className="block text-sm text-tenue">{f.nombre_cientifico}</i>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}

        {paginas > 1 && (
          <nav aria-label="Páginas" className="mt-8 flex items-center justify-center gap-4 text-sm">
            {filtros.pagina > 1 && (
              <Link
                className="boton boton-claro"
                href={enlace({ ...filtros, pagina: filtros.pagina - 1 })}
              >
                Anterior
              </Link>
            )}
            <span>
              Página {filtros.pagina} de {paginas}
            </span>
            {filtros.pagina < paginas && (
              <Link
                className="boton boton-claro"
                href={enlace({ ...filtros, pagina: filtros.pagina + 1 })}
              >
                Siguiente
              </Link>
            )}
          </nav>
        )}
      </div>
    </MarcoPublico>
  );
}
