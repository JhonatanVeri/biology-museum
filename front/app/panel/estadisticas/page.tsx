"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Cargando, Falla, Mensaje, Titulo } from "@/components/panel/piezas";
import { useApi } from "@/components/panel/sesion";
import type { Estadisticas } from "@/lib/tipos";

const PERIODOS = [7, 30, 90];
const diaCorto = (d: string) =>
  new Date(`${d}T12:00:00Z`).toLocaleDateString("es-CO", { day: "numeric", month: "short" });

export default function PaginaEstadisticas() {
  const llamar = useApi();
  const [dias, setDias] = useState(30);
  const { data, error } = useQuery({
    queryKey: ["estadisticas", dias],
    queryFn: () => llamar<Estadisticas>(`/estadisticas?dias=${dias}`),
    placeholderData: keepPreviousData,
  });

  return (
    <>
      <Titulo
        accion={
          <div role="group" aria-label="Período" className="flex gap-2">
            {PERIODOS.map((d) => (
              <button
                key={d}
                aria-pressed={d === dias}
                onClick={() => setDias(d)}
                className="boton boton-claro aria-pressed:border-azul aria-pressed:bg-azul aria-pressed:text-white"
              >
                {d} días
              </button>
            ))}
          </div>
        }
      >
        Estadísticas
      </Titulo>
      <Falla error={error} />
      {data ? <Tablero datos={data} /> : !error && <Cargando />}
    </>
  );
}

function Tablero({ datos }: { datos: Estadisticas }) {
  const maximoDia = Math.max(1, ...datos.por_dia.map((d) => d.qr + d.web));
  const maximoFicha = Math.max(1, ...datos.mas_vistas.map((f) => f.total));
  const ultimo = datos.por_dia.length - 1;
  return (
    <div className="grid gap-5">
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {(
          [
            ["Visitas", datos.total],
            ["Por QR en el museo", datos.qr],
            ["Desde la web", datos.web],
            ["Fichas publicadas", datos.fichas_publicadas],
          ] as const
        ).map(([nombre, valor]) => (
          <div key={nombre} className="tarjeta p-4">
            <dt className="text-sm text-tenue">{nombre}</dt>
            <dd className="mt-1 text-3xl font-bold text-azul">{valor.toLocaleString("es-CO")}</dd>
          </div>
        ))}
      </dl>
      {datos.total === 0 ? (
        <Mensaje>Nadie ha visitado las fichas en este período.</Mensaje>
      ) : (
        <>
          <section className="tarjeta p-5">
            <div className="flex flex-wrap justify-between gap-2">
              <h2 className="font-bold">Visitas por día</h2>
              <Leyenda />
            </div>
            <div className="mt-5 flex h-44 items-end gap-0.5 border-b border-borde">
              {datos.por_dia.map((d) => (
                <div
                  key={d.dia}
                  title={`${diaCorto(d.dia)}: ${d.qr} por QR y ${d.web} por la web`}
                  className="flex h-full flex-1 flex-col justify-end gap-px hover:bg-fondo"
                >
                  <span className="bg-azul" style={{ height: `${(d.web / maximoDia) * 100}%` }} />
                  <span className="bg-rojo" style={{ height: `${(d.qr / maximoDia) * 100}%` }} />
                </div>
              ))}
            </div>
            <div className="mt-2 flex justify-between text-xs text-tenue">
              <span>{diaCorto(datos.por_dia[0].dia)}</span>
              <span>Día más alto: {maximoDia}</span>
              <span>{diaCorto(datos.por_dia[ultimo].dia)}</span>
            </div>
          </section>
          <section className="tarjeta p-5">
            <div className="flex flex-wrap justify-between gap-2">
              <h2 className="font-bold">Fichas más vistas</h2>
              <Leyenda />
            </div>
            <ol className="mt-4 grid gap-4">
              {datos.mas_vistas.map((f) => (
                <li key={f.codigo}>
                  <span className="flex justify-between gap-4 text-sm">
                    <span>
                      <b>{f.nombre_comun}</b> <i className="text-tenue">{f.nombre_cientifico}</i>
                    </span>
                    <span className="shrink-0">
                      <b>{f.total}</b>{" "}
                      <span className="text-tenue">
                        ({f.qr} QR, {f.web} web)
                      </span>
                    </span>
                  </span>
                  <span className="mt-1 flex h-3 gap-px" aria-hidden>
                    <span className="bg-rojo" style={{ width: `${(f.qr / maximoFicha) * 100}%` }} />
                    <span className="bg-azul" style={{ width: `${(f.web / maximoFicha) * 100}%` }} />
                  </span>
                </li>
              ))}
            </ol>
          </section>
        </>
      )}
      {datos.recorridos.length > 0 && (
        <section className="tarjeta p-5">
          <h2 className="font-bold">Recorridos</h2>
          <ul className="mt-3 divide-y divide-borde text-sm">
            {datos.recorridos.map((r, n) => (
              <li key={n} className="flex flex-wrap justify-between gap-2 py-3">
                <b>{r.nombre}</b>
                <span>
                  {r.empezaron} {r.empezaron === 1 ? "inicio" : "inicios"}, {r.terminaron}{" "}
                  {r.terminaron === 1 ? "completo" : "completos"}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function Leyenda() {
  return (
    <p className="flex gap-4 text-sm text-tenue">
      <span className="flex items-center gap-1.5">
        <span className="size-3 bg-rojo" /> QR
      </span>
      <span className="flex items-center gap-1.5">
        <span className="size-3 bg-azul" /> Web
      </span>
    </p>
  );
}
