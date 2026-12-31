"use client";

import { useQuery } from "@tanstack/react-query";
import { Printer } from "lucide-react";
import { useState } from "react";
import { Cargando, Falla, Mensaje, Titulo } from "@/components/panel/piezas";
import { AvisoLocal, QR } from "@/components/panel/QR";
import { useApi } from "@/components/panel/sesion";
import { MUSEO } from "@/lib/museo";
import type { EtiquetaQR } from "@/lib/tipos";

export default function Etiquetas() {
  const llamar = useApi();
  const [excluidas, setExcluidas] = useState<ReadonlySet<string>>(new Set());
  const { data, error } = useQuery({
    queryKey: ["etiquetas"],
    queryFn: () => llamar<EtiquetaQR[]>("/fichas/etiquetas"),
  });
  if (error) return <Falla error={error} />;
  if (!data) return <Cargando />;

  const elegidas = data.filter((e) => !excluidas.has(e.codigo)).length;
  const alternar = (codigo: string) => {
    const nuevas = new Set(excluidas);
    if (!nuevas.delete(codigo)) nuevas.add(codigo);
    setExcluidas(nuevas);
  };

  return (
    <>
      <div className="print:hidden">
        <Titulo
          accion={
            <button className="boton boton-rojo" disabled={!elegidas} onClick={() => print()}>
              <Printer size={18} aria-hidden /> Imprimir {elegidas}
            </button>
          }
        >
          Etiquetas con QR
        </Titulo>
        {data.length > 0 && (
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-tenue">
              Solo aparecen las fichas publicadas. Desmarca las que no necesites.
            </p>
            <button
              className="boton boton-claro"
              onClick={() =>
                setExcluidas(new Set(elegidas ? data.map((e) => e.codigo) : undefined))
              }
            >
              {elegidas ? "Desmarcar todas" : "Marcar todas"}
            </button>
          </div>
        )}
      </div>
      {data.length === 0 ? (
        <Mensaje>Publica una ficha para generar su código QR.</Mensaje>
      ) : (
        <>
          <AvisoLocal direccion={data[0].direccion} />
          <ul className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3 print:mt-0 print:grid-cols-3 print:gap-2">
            {data.map((e) => {
              const incluida = !excluidas.has(e.codigo);
              return (
                <li
                  key={e.codigo}
                  className={`break-inside-avoid ${incluida ? "" : "opacity-40 print:hidden"}`}
                >
                  <label className="flex h-full cursor-pointer flex-col items-center rounded-lg border border-dashed border-[#8c96a3] bg-white p-3 text-center">
                    <input
                      type="checkbox"
                      checked={incluida}
                      onChange={() => alternar(e.codigo)}
                      className="size-5 self-start accent-azul print:hidden"
                    />
                    <QR etiqueta={e} className="w-full max-w-40" />
                    <b className="leading-tight">{e.nombre_comun}</b>
                    <i className="text-sm">{e.nombre_cientifico}</i>
                    <span className="mt-1 text-xs text-balance text-tenue">{MUSEO}</span>
                    <span className="text-xs text-tenue">{e.codigo}</span>
                  </label>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </>
  );
}
