"use client";

import { useQuery } from "@tanstack/react-query";
import { CircleAlert, CircleCheck } from "lucide-react";
import { Cargando, Falla, Titulo } from "@/components/panel/piezas";
import { useApi } from "@/components/panel/sesion";
import type { Servicio } from "@/lib/tipos";

export default function Sistema() {
  const llamar = useApi();
  const { data, error, refetch, isFetching } = useQuery({
    queryKey: ["sistema"],
    queryFn: () => llamar<Servicio[]>("/sistema"),
  });
  return (
    <>
      <Titulo
        accion={
          <button className="boton boton-claro" disabled={isFetching} onClick={() => refetch()}>
            {isFetching ? "Revisando…" : "Revisar de nuevo"}
          </button>
        }
      >
        Estado del sistema
      </Titulo>
      <Falla error={error} />
      {!data ? (
        !error && <Cargando />
      ) : (
        <ul className="tarjeta divide-y divide-borde">
          {data.map((s) => (
            <li key={s.nombre} className="flex items-center gap-4 p-4">
              {s.ok ? (
                <CircleCheck className="shrink-0 text-biologia" aria-label="Bien" />
              ) : (
                <CircleAlert className="shrink-0 text-rojo" aria-label="Requiere atención" />
              )}
              <span>
                <b className="block">{s.nombre}</b>
                <span className="text-sm text-tenue">{s.detalle}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
