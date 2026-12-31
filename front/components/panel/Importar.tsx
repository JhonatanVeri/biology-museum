"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Download, FileUp } from "lucide-react";
import { useState } from "react";
import type { ResultadoImportacion } from "@/lib/tipos";
import { Falla } from "./piezas";
import { useApi } from "./sesion";

const MAXIMO_MB = 4;
const especies = (n: number) => (n === 1 ? "1 especie" : `${n} especies`);

export function Importar({ plantilla }: { plantilla: () => void }) {
  const llamar = useApi();
  const cache = useQueryClient();
  const [archivo, setArchivo] = useState<File>();

  const enviar = (f: File, guardar: boolean) => {
    if (f.size > MAXIMO_MB * 1024 * 1024) {
      throw new Error(`El archivo pesa más de ${MAXIMO_MB} MB. Divídelo en varios.`);
    }
    const datos = new FormData();
    datos.set("archivo", f);
    return llamar<ResultadoImportacion>(`/fichas/importacion?guardar=${guardar}`, "POST", datos);
  };
  const revisar = useMutation({ mutationFn: async (f: File) => enviar(f, false) });
  const cargar = useMutation({
    mutationFn: async (f: File) => enviar(f, true),
    onSuccess: () => {
      setArchivo(undefined);
      revisar.reset();
      cache.invalidateQueries({ queryKey: ["fichas"] });
      cache.invalidateQueries({ queryKey: ["auditoria"] });
    },
  });
  const ocupado = revisar.isPending || cargar.isPending;
  const revision = revisar.data;

  return (
    <section className="tarjeta p-5">
      <h2 className="font-bold">Importar desde Excel</h2>
      <p className="mt-1 text-sm text-tenue">
        Llena la plantilla con una especie por fila y súbela. Antes de guardar verás qué filas tienen
        problemas. Todo entra como borrador, para agregarle las fotos después.
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <button className="boton boton-claro" onClick={plantilla}>
          <Download size={16} aria-hidden /> Descargar plantilla
        </button>
        <label
          className={`boton boton-rojo focus-within:outline-3 focus-within:outline-azul ${ocupado ? "opacity-50" : "cursor-pointer"}`}
        >
          <FileUp size={16} aria-hidden /> {revisar.isPending ? "Revisando…" : "Elegir archivo"}
          <input
            type="file"
            accept=".xlsx"
            className="sr-only"
            disabled={ocupado}
            onChange={(e) => {
              const elegido = e.target.files?.[0];
              e.target.value = "";
              if (!elegido) return;
              cargar.reset();
              setArchivo(elegido);
              revisar.mutate(elegido);
            }}
          />
        </label>
      </div>
      <Falla error={revisar.error ?? cargar.error} />

      {revision && archivo && (
        <div className="mt-5 border-t border-borde pt-4">
          <p role="status">
            <b>{archivo.name}:</b>{" "}
            {revision.listas > 0
              ? `${especies(revision.listas)} para importar.`
              : "no hay especies nuevas para importar."}
          </p>
          {revision.listas > 0 && (
            <>
              <p className="text-sm text-tenue">
                {revision.ejemplos.join(", ")}
                {revision.listas > revision.ejemplos.length && "…"}
              </p>
              <button
                className="boton boton-rojo mt-3"
                disabled={ocupado}
                onClick={() => cargar.mutate(archivo)}
              >
                {cargar.isPending ? "Importando…" : `Importar ${especies(revision.listas)}`}
              </button>
            </>
          )}
          <Problemas filas={revision.problemas} />
        </div>
      )}
      {cargar.data && (
        <p role="status" className="mt-4 font-semibold text-biologia">
          Listo: {especies(cargar.data.listas)} en borrador. Las encuentras en Fichas.
        </p>
      )}
    </section>
  );
}

function Problemas({ filas }: { filas: ResultadoImportacion["problemas"] }) {
  if (filas.length === 0) return null;
  return (
    <>
      <h3 className="mt-5 text-sm font-bold">
        {filas.length === 1 ? "1 fila no se importará" : `${filas.length} filas no se importarán`}
      </h3>
      <ul className="mt-2 max-h-72 divide-y divide-borde overflow-y-auto rounded-lg border border-borde text-sm">
        {filas.map((f) => (
          <li key={f.fila} className="flex gap-3 p-3">
            <span className="w-16 shrink-0 text-tenue">Fila {f.fila}</span>
            <span>
              <b>{f.nombre || "Sin nombre"}</b>
              <span className="block">{f.motivo}</span>
            </span>
          </li>
        ))}
      </ul>
    </>
  );
}
