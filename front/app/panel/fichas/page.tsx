"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FileSpreadsheet, Plus, QrCode } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Foto } from "@/components/Foto";
import {
  Cargando,
  Etiqueta,
  Falla,
  Mensaje,
  Paginacion,
  Titulo,
} from "@/components/panel/piezas";
import { useApi } from "@/components/panel/sesion";
import { fecha } from "@/lib/fechas";
import { DIAS_PAPELERA } from "@/lib/museo";
import type { FichaAdmin, Pagina } from "@/lib/tipos";

const POR_PAGINA = 20;

export default function Fichas() {
  const llamar = useApi();
  const cache = useQueryClient();
  const [buscar, setBuscar] = useState("");
  const [vista, setVista] = useState("");
  const [pagina, setPagina] = useState(1);
  const papelera = vista === "papelera";

  const p = new URLSearchParams({ buscar, pagina: String(pagina), por_pagina: String(POR_PAGINA) });
  if (papelera) p.set("papelera", "true");
  else if (vista) p.set("estado", vista);

  const { data, error, isPlaceholderData } = useQuery({
    queryKey: ["fichas", p.toString()],
    queryFn: () => llamar<Pagina<FichaAdmin>>(`/fichas?${p}`),
    placeholderData: keepPreviousData,
  });
  const restaurar = useMutation({
    mutationFn: (id: string) => llamar(`/fichas/${id}/restaurar`, "POST"),
    onSuccess: () => cache.invalidateQueries({ queryKey: ["fichas"] }),
  });

  // Al restaurar o borrar lo último de una página, se vuelve a la anterior
  if (data && !isPlaceholderData && data.fichas.length === 0 && pagina > 1) setPagina(pagina - 1);

  return (
    <>
      <Titulo
        accion={
          <div className="flex flex-wrap gap-2">
            <Link href="/panel/fichas/datos" className="boton boton-claro">
              <FileSpreadsheet size={18} aria-hidden /> Datos
            </Link>
            <Link href="/panel/fichas/etiquetas" className="boton boton-claro">
              <QrCode size={18} aria-hidden /> Imprimir QR
            </Link>
            <Link href="/panel/fichas/nueva" className="boton boton-rojo">
              <Plus size={18} aria-hidden /> Nueva ficha
            </Link>
          </div>
        }
      >
        Fichas
      </Titulo>
      <div className="mb-5 flex flex-col gap-3 sm:flex-row">
        <input
          type="search"
          aria-label="Buscar ficha"
          placeholder="Nombre común o científico"
          className="campo"
          value={buscar}
          onChange={(e) => {
            setBuscar(e.target.value);
            setPagina(1);
          }}
        />
        <select
          aria-label="Filtrar por estado"
          className="campo sm:w-56"
          value={vista}
          onChange={(e) => {
            setVista(e.target.value);
            setPagina(1);
          }}
        >
          <option value="">Todas</option>
          <option value="publicada">Publicadas</option>
          <option value="borrador">Con borrador</option>
          <option value="privada">Privadas</option>
          <option value="papelera">Papelera</option>
        </select>
      </div>
      <Falla error={error ?? restaurar.error} />
      {papelera && (
        <p className="mb-4 text-sm text-tenue">
          Las fichas eliminadas se borran para siempre a los {DIAS_PAPELERA} días.
        </p>
      )}
      {!data ? (
        !error && <Cargando />
      ) : data.fichas.length === 0 ? (
        <Mensaje>
          {papelera
            ? "La papelera está vacía."
            : buscar || vista
              ? "Ninguna ficha coincide con el filtro."
              : "Aún no hay fichas. Crea la primera."}
        </Mensaje>
      ) : (
        <ul className="tarjeta divide-y divide-borde overflow-hidden">
          {data.fichas.map((f) => {
            const vigente = f.versiones.find((v) => ["publicada", "privada"].includes(v.estado));
            const v = vigente ?? f.versiones[0];
            const estados = f.versiones.filter((x) => x.estado !== "antigua");
            return (
              <li key={f.id} className="flex flex-wrap items-center gap-4 p-3 hover:bg-fondo sm:p-4">
                <span className="relative h-14 w-18 shrink-0 overflow-hidden rounded-lg">
                  <Foto url={v.imagenes[0]?.url} alt="" tamanos="72px" />
                </span>
                <span className="min-w-40 flex-1">
                  {papelera ? (
                    <b>{v.nombre_comun}</b>
                  ) : (
                    <Link href={`/panel/fichas/${f.id}`} className="font-bold hover:text-rojo">
                      {v.nombre_comun}
                    </Link>
                  )}
                  <span className="block text-sm text-tenue">
                    <i>{v.nombre_cientifico}</i>
                    {f.eliminada_en && `, eliminada el ${fecha(f.eliminada_en)}`}
                  </span>
                </span>
                {papelera ? (
                  <button
                    className="boton boton-claro"
                    disabled={restaurar.isPending}
                    onClick={() => restaurar.mutate(f.id)}
                  >
                    Restaurar
                  </button>
                ) : (
                  <span className="flex gap-2">
                    {estados.map((x) => (
                      <Etiqueta key={x.numero} estado={x.estado} />
                    ))}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <Paginacion pagina={pagina} total={data?.total ?? 0} porPagina={POR_PAGINA} ir={setPagina} />
    </>
  );
}
