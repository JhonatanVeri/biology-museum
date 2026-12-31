"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Cargando, Falla, Mensaje, Paginacion, Titulo } from "@/components/panel/piezas";
import { useApi, useCuenta } from "@/components/panel/sesion";
import { fechaHora } from "@/lib/fechas";
import type { Registro } from "@/lib/tipos";

const POR_PAGINA = 30;
const ACCIONES: Record<string, string> = {
  crear: "Creó",
  importar: "Importó desde Excel",
  editar: "Editó",
  crear_version: "Creó una versión",
  cambiar_estado: "Cambió el estado",
  reemplazar: "Reemplazó",
  revertir: "Volvió a una versión",
  imagen: "Cambió una foto",
  eliminar: "Envió a la papelera",
  borrar: "Eliminó",
  restaurar: "Restauró",
  purgar: "Borró definitivamente",
};

export default function Auditoria() {
  const llamar = useApi();
  const { rol } = useCuenta();
  const [pagina, setPagina] = useState(1);
  const { data, error } = useQuery({
    queryKey: ["auditoria", pagina],
    queryFn: () =>
      llamar<{ total: number; registros: Registro[] }>(
        `/auditoria?pagina=${pagina}&por_pagina=${POR_PAGINA}`,
      ),
    placeholderData: keepPreviousData,
  });
  return (
    <>
      <Titulo>Auditoría</Titulo>
      <p className="-mt-4 mb-5 text-sm text-tenue">
        {rol === "super_admin" ? "Cambios de todas las cuentas." : "Los cambios que has hecho."}
      </p>
      <Falla error={error} />
      {!data ? (
        !error && <Cargando />
      ) : data.total === 0 ? (
        <Mensaje>Todavía no hay cambios registrados.</Mensaje>
      ) : (
        <div className="tarjeta overflow-x-auto">
          <table className="w-full min-w-3xl text-left text-sm">
            <thead className="border-b border-borde bg-fondo">
              <tr>
                {["Fecha", "Usuario", "Acción", "Sobre", "Campo", "Antes", "Después"].map((t) => (
                  <th key={t} scope="col" className="p-3 font-semibold">
                    {t}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-borde align-top">
              {data.registros.map((r) => (
                <tr key={r.id}>
                  <td className="whitespace-nowrap p-3 text-tenue">{fechaHora(r.fecha)}</td>
                  <td className="p-3">{r.usuario}</td>
                  <td className="p-3">{ACCIONES[r.accion] ?? r.accion}</td>
                  <td className="p-3 font-semibold">{r.etiqueta}</td>
                  <td className="p-3">{r.campo?.replaceAll("_", " ")}</td>
                  <td className="max-w-52 break-words p-3 text-tenue">{r.valor_anterior}</td>
                  <td className="max-w-52 break-words p-3">{r.valor_nuevo}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Paginacion pagina={pagina} total={data?.total ?? 0} porPagina={POR_PAGINA} ir={setPagina} />
    </>
  );
}
