"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import type { FichaAdmin, Pagina, ParadaAdmin, RecorridoAdmin } from "@/lib/tipos";
import { TarjetaQR } from "./DescargarQR";
import { Falla, Titulo } from "./piezas";
import { useApi } from "./sesion";

const MAX_PARADAS = 30;

/** Qué le falta a una pregunta, o nada si está completa. */
function problema(p: ParadaAdmin): string | undefined {
  if (!p.pregunta.trim()) return;
  if (p.opciones.filter((o) => o.trim()).length < 2) return "Escribe al menos dos opciones.";
  if (p.correcta === null || !p.opciones[p.correcta]?.trim()) return "Marca la opción correcta.";
}

/** Quita las opciones vacías sin perder cuál es la correcta. */
function limpiar(p: ParadaAdmin) {
  const llenas = p.opciones.map((texto, n) => ({ texto, n })).filter((o) => o.texto.trim());
  const correcta = llenas.findIndex((o) => o.n === p.correcta);
  return {
    especie_id: p.especie_id,
    pregunta: p.pregunta,
    opciones: llenas.map((o) => o.texto),
    correcta: correcta < 0 ? null : correcta,
    explicacion: p.explicacion,
  };
}

export function EditorRecorrido({ inicial }: { inicial?: RecorridoAdmin }) {
  const llamar = useApi();
  const cache = useQueryClient();
  const router = useRouter();
  const [nombre, setNombre] = useState(inicial?.nombre ?? "");
  const [descripcion, setDescripcion] = useState(inicial?.descripcion ?? "");
  const [paradas, setParadas] = useState<ParadaAdmin[]>(inicial?.paradas ?? []);
  const [guardado, setGuardado] = useState(false);
  const base = useRef(inicial?.huella);

  const guardar = useMutation({
    mutationFn: (publicado: boolean) => {
      const cuerpo = { nombre, descripcion, publicado, paradas: paradas.map(limpiar) };
      return inicial
        ? llamar<RecorridoAdmin>(`/recorridos/${inicial.id}?base=${base.current}`, "PUT", cuerpo)
        : llamar<RecorridoAdmin>("/recorridos", "POST", cuerpo);
    },
    onSuccess: (r) => {
      base.current = r.huella;
      cache.setQueryData(["recorrido", r.id], r);
      cache.invalidateQueries({ queryKey: ["recorridos"] });
      cache.invalidateQueries({ queryKey: ["auditoria"] });
      setGuardado(true);
      if (!inicial) router.replace(`/panel/recorridos/${r.id}`);
    },
  });
  const eliminar = useMutation({
    mutationFn: () => llamar(`/recorridos/${inicial!.id}`, "DELETE"),
    onSuccess: () => {
      cache.invalidateQueries({ queryKey: ["recorridos"] });
      router.replace("/panel/recorridos");
    },
  });

  const cambiar = (nuevas: ParadaAdmin[]) => {
    setParadas(nuevas);
    setGuardado(false);
  };
  const editar = (n: number, cambio: Partial<ParadaAdmin>) =>
    cambiar(paradas.map((p, i) => (i === n ? { ...p, ...cambio } : p)));
  const mover = (n: number, hacia: number) => {
    const nuevas = [...paradas];
    [nuevas[n], nuevas[hacia]] = [nuevas[hacia], nuevas[n]];
    cambiar(nuevas);
  };

  const incompleto = !nombre.trim() || paradas.some(problema);
  const ocupado = guardar.isPending || eliminar.isPending;
  const publicado = inicial?.publicado ?? false;

  return (
    <>
      <Titulo
        accion={
          publicado && (
            <Link
              href={`/recorridos/${inicial!.codigo}`}
              target="_blank"
              className="boton boton-claro"
            >
              Ver recorrido
            </Link>
          )
        }
      >
        {inicial?.nombre ?? "Nuevo recorrido"}
      </Titulo>
      <div className="grid items-start gap-5 xl:grid-cols-[1fr_18rem]">
        <div className="grid gap-5">
          <section className="tarjeta grid gap-4 p-5">
            <label className="text-sm font-semibold">
              Nombre
              <input
                className="campo mt-1 font-normal"
                maxLength={120}
                value={nombre}
                onChange={(e) => {
                  setNombre(e.target.value);
                  setGuardado(false);
                }}
              />
            </label>
            <label className="text-sm font-semibold">
              Descripción <span className="font-normal text-tenue">(opcional)</span>
              <textarea
                rows={2}
                className="campo mt-1 font-normal"
                maxLength={500}
                value={descripcion}
                onChange={(e) => {
                  setDescripcion(e.target.value);
                  setGuardado(false);
                }}
              />
            </label>
          </section>
          <ol className="grid gap-4">
            {paradas.map((p, n) => (
              <li key={p.especie_id} className="tarjeta p-5">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="min-w-40 flex-1 font-bold">
                    {n + 1}. {p.nombre_comun}
                  </h2>
                  <button
                    className="boton boton-claro solo-icono px-3"
                    aria-label={`Subir ${p.nombre_comun}`}
                    disabled={n === 0}
                    onClick={() => mover(n, n - 1)}
                  >
                    <ArrowUp size={16} aria-hidden />
                  </button>
                  <button
                    className="boton boton-claro solo-icono px-3"
                    aria-label={`Bajar ${p.nombre_comun}`}
                    disabled={n === paradas.length - 1}
                    onClick={() => mover(n, n + 1)}
                  >
                    <ArrowDown size={16} aria-hidden />
                  </button>
                  <button
                    className="boton boton-claro solo-icono px-3 text-rojo"
                    aria-label={`Quitar ${p.nombre_comun}`}
                    onClick={() => cambiar(paradas.filter((_, i) => i !== n))}
                  >
                    <Trash2 size={16} aria-hidden />
                  </button>
                </div>
                {!p.visible && (
                  <p className="mt-2 text-sm text-rojo">
                    Esta ficha no está publicada, así que los visitantes no ven esta parada.
                  </p>
                )}
                <Pregunta parada={p} cambiar={(cambio) => editar(n, cambio)} />
              </li>
            ))}
          </ol>
          {paradas.length < MAX_PARADAS && (
            <AgregarParada
              usadas={paradas.map((p) => p.especie_id)}
              agregar={(especie_id, nombre_comun) =>
                cambiar([
                  ...paradas,
                  {
                    especie_id,
                    nombre_comun,
                    visible: true,
                    pregunta: "",
                    opciones: ["", ""],
                    correcta: null,
                    explicacion: "",
                  },
                ])
              }
            />
          )}
        </div>
        <aside className="grid gap-5 xl:sticky xl:top-5">
          <section className="tarjeta grid gap-2 p-4">
            <Falla error={guardar.error ?? eliminar.error} />
            <button
              className="boton boton-rojo"
              disabled={ocupado || incompleto}
              onClick={() => guardar.mutate(publicado)}
            >
              {guardar.isPending ? "Guardando…" : publicado ? "Guardar cambios" : "Guardar borrador"}
            </button>
            <button
              className="boton boton-claro"
              disabled={ocupado || incompleto || (!publicado && paradas.length === 0)}
              onClick={() => guardar.mutate(!publicado)}
            >
              {publicado ? "Quitar del sitio" : "Guardar y publicar"}
            </button>
            {inicial && (
              <button
                className="boton text-rojo hover:bg-[#fbeced]"
                disabled={ocupado}
                onClick={() => {
                  if (confirm("¿Eliminar este recorrido y sus estadísticas? No se puede deshacer.")) {
                    eliminar.mutate();
                  }
                }}
              >
                Eliminar recorrido
              </button>
            )}
            <p role="status" className="text-sm font-semibold text-biologia empty:hidden">
              {guardado && "Cambios guardados."}
            </p>
          </section>
          {inicial && publicado && (
            <TarjetaQR
              codigo={inicial.codigo}
              nombre={inicial.nombre}
              direccion={inicial.direccion}
              svg={inicial.svg}
            />
          )}
        </aside>
      </div>
    </>
  );
}

type PropsPregunta = { parada: ParadaAdmin; cambiar: (c: Partial<ParadaAdmin>) => void };

function Pregunta({ parada: p, cambiar }: PropsPregunta) {
  const falta = problema(p);
  // Siempre queda un renglón vacío para otra opción, hasta cuatro
  const opciones = [...p.opciones];
  while (opciones.length < 2 || (opciones.length < 4 && opciones.at(-1)?.trim())) opciones.push("");

  return (
    <div className="mt-3 grid gap-3">
      <label className="text-sm font-semibold">
        Pregunta <span className="font-normal text-tenue">(opcional)</span>
        <input
          className="campo mt-1 font-normal"
          maxLength={500}
          placeholder="¿De qué se alimenta?"
          value={p.pregunta}
          onChange={(e) => cambiar({ pregunta: e.target.value })}
        />
      </label>
      {p.pregunta.trim() && (
        <>
          <fieldset className="grid gap-2">
            <legend className="mb-1 text-sm font-semibold">Opciones: marca la correcta</legend>
            {opciones.map((texto, n) => (
              <div key={n} className="flex items-center gap-3">
                <input
                  type="radio"
                  name={`correcta-${p.especie_id}`}
                  aria-label={`La opción ${n + 1} es la correcta`}
                  className="size-5 accent-biologia"
                  checked={p.correcta === n}
                  onChange={() => cambiar({ correcta: n })}
                />
                <input
                  aria-label={`Opción ${n + 1}`}
                  className="campo"
                  maxLength={160}
                  value={texto}
                  onChange={(e) =>
                    cambiar({ opciones: opciones.map((o, i) => (i === n ? e.target.value : o)) })
                  }
                />
              </div>
            ))}
          </fieldset>
          <label className="text-sm font-semibold">
            Explicación <span className="font-normal text-tenue">(opcional, sale al responder)</span>
            <input
              className="campo mt-1 font-normal"
              maxLength={500}
              value={p.explicacion}
              onChange={(e) => cambiar({ explicacion: e.target.value })}
            />
          </label>
          {falta && <p className="text-sm text-rojo">{falta}</p>}
        </>
      )}
    </div>
  );
}

type PropsAgregar = { usadas: string[]; agregar: (id: string, nombre: string) => void };

function AgregarParada({ usadas, agregar }: PropsAgregar) {
  const llamar = useApi();
  const [buscar, setBuscar] = useState("");
  const p = new URLSearchParams({ estado: "publicada", por_pagina: "8", buscar });
  const { data, error } = useQuery({
    queryKey: ["fichas", p.toString()],
    queryFn: () => llamar<Pagina<FichaAdmin>>(`/fichas?${p}`),
    enabled: buscar.trim().length > 1,
  });
  const libres = data?.fichas.filter((f) => !usadas.includes(f.id));
  return (
    <section className="rounded-2xl border border-dashed border-[#8c96a3] p-5">
      <label className="text-sm font-semibold">
        Agregar una parada
        <input
          type="search"
          className="campo mt-1 font-normal"
          placeholder="Busca una especie publicada"
          value={buscar}
          onChange={(e) => setBuscar(e.target.value)}
        />
      </label>
      <Falla error={error} />
      {libres && buscar.trim().length > 1 && (
        <ul className="mt-2 grid gap-1">
          {libres.length === 0 && (
            <li className="p-2 text-sm text-tenue">No hay otras especies publicadas con ese nombre.</li>
          )}
          {libres.map((f) => {
            const v = f.versiones.find((x) => x.estado === "publicada")!;
            return (
              <li key={f.id}>
                <button
                  className="flex min-h-11 w-full items-center gap-2 rounded-lg px-2 text-left text-sm hover:bg-white"
                  onClick={() => {
                    agregar(f.id, v.nombre_comun);
                    setBuscar("");
                  }}
                >
                  <Plus size={16} aria-hidden />
                  <span>
                    <b>{v.nombre_comun}</b> <i className="text-tenue">{v.nombre_cientifico}</i>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
