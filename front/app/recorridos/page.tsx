import type { Metadata } from "next";
import Link from "next/link";
import { Foto } from "@/components/Foto";
import { MarcoPublico } from "@/components/MarcoPublico";
import { api } from "@/lib/api";
import { enIdioma } from "@/lib/idioma";
import { idiomaActual } from "@/lib/idioma-servidor";
import type { RecorridoResumen } from "@/lib/tipos";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await idiomaActual();
  return { title: t.recorridos, description: t.recorridosEntrada };
}
export const dynamic = "force-dynamic";

export default async function Recorridos() {
  const recorridos = await api<RecorridoResumen[]>("/publico/recorridos");
  const { idioma, t } = await idiomaActual();
  return (
    <MarcoPublico>
      <div className="mx-auto max-w-6xl px-4 pt-12 sm:px-6">
        <h1 className="text-3xl font-bold tracking-tight text-azul sm:text-4xl">{t.recorridos}</h1>
        <p className="mt-4 max-w-xl text-base text-tenue sm:text-lg">
          {t.recorridosEntrada}
        </p>
        {recorridos.length === 0 ? (
          <p className="tarjeta mt-12 p-12 text-center">{t.sinRecorridos}</p>
        ) : (
          <ul className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {recorridos.map((r) => (
              <li key={r.codigo}>
                <Link
                  href={`/recorridos/${r.codigo}`}
                  className="tarjeta group block h-full overflow-hidden transition-shadow hover:shadow-lg"
                >
                  <span className="relative block aspect-video">
                    <Foto
                      url={r.imagen ?? undefined}
                      alt=""
                      tamanos="(min-width: 1024px) 360px, (min-width: 640px) 50vw, 100vw"
                    />
                  </span>
                  <span className="block p-6">
                    <span className="text-xs font-semibold text-biologia">
                      {r.paradas} {r.paradas === 1 ? t.parada : t.paradas}
                    </span>
                    <span className="mt-2 block text-lg font-bold text-azul group-hover:text-rojo">
                      {enIdioma(idioma, r.nombre, r.nombre_en)}
                    </span>
                    <span className="mt-1 block text-sm text-tenue">
                      {enIdioma(idioma, r.descripcion, r.descripcion_en)}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </MarcoPublico>
  );
}
