import type { Metadata } from "next";
import Link from "next/link";
import { Foto } from "@/components/Foto";
import { MarcoPublico } from "@/components/MarcoPublico";
import { api } from "@/lib/api";
import type { RecorridoResumen } from "@/lib/tipos";

export const metadata: Metadata = {
  title: "Recorridos",
  description: "Rutas por las especies del museo, con preguntas para poner a prueba lo que ves.",
};
export const dynamic = "force-dynamic";

export default async function Recorridos() {
  const recorridos = await api<RecorridoResumen[]>("/publico/recorridos");
  return (
    <MarcoPublico>
      <div className="mx-auto max-w-6xl px-4 pt-12 sm:px-6">
        <h1 className="text-3xl font-bold tracking-tight text-azul sm:text-4xl">Recorridos</h1>
        <p className="mt-4 max-w-xl text-base text-tenue sm:text-lg">
          Sigue una ruta por el museo, busca cada ejemplar y responde las preguntas.
        </p>
        {recorridos.length === 0 ? (
          <p className="tarjeta mt-12 p-12 text-center">Todavía no hay recorridos publicados.</p>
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
                      {r.paradas === 1 ? "1 parada" : `${r.paradas} paradas`}
                    </span>
                    <span className="mt-2 block text-lg font-bold text-azul group-hover:text-rojo">
                      {r.nombre}
                    </span>
                    <span className="mt-1 block text-sm text-tenue">{r.descripcion}</span>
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
