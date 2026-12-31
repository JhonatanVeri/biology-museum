"use client";

import type { Contenido } from "@/lib/tipos";

type Campo = { nombre: keyof Contenido; rotulo: string; obligatorio?: true; largo?: true; max: number };

const CAMPOS: Campo[] = [
  { nombre: "nombre_comun", rotulo: "Nombre común", obligatorio: true, max: 160 },
  { nombre: "nombre_cientifico", rotulo: "Nombre científico", obligatorio: true, max: 160 },
  { nombre: "categoria", rotulo: "Categoría", obligatorio: true, max: 80 },
  { nombre: "especie_nombre", rotulo: "Especie", obligatorio: true, max: 160 },
  { nombre: "estado_conservacion", rotulo: "Estado de conservación", max: 80 },
  { nombre: "autor", rotulo: "Autor", max: 160 },
  { nombre: "medidas", rotulo: "Medidas", largo: true, max: 5000 },
  { nombre: "area_distribucion", rotulo: "Área de distribución", largo: true, max: 5000 },
];

const CLASIFICACION: Campo[] = [
  { nombre: "reino", rotulo: "Reino", max: 80 },
  { nombre: "filo", rotulo: "Filo", max: 80 },
  { nombre: "clase", rotulo: "Clase", max: 80 },
  { nombre: "orden", rotulo: "Orden", max: 80 },
  { nombre: "familia", rotulo: "Familia", max: 80 },
  { nombre: "genero", rotulo: "Género", max: 80 },
];

type Props = {
  inicial?: Contenido;
  guardar: (datos: Contenido) => void;
  guardando: boolean;
  boton: string;
  bloqueado?: boolean;
};

export function FormularioFicha({ inicial, guardar, guardando, boton, bloqueado }: Props) {
  const dibujar = ({ nombre, rotulo, obligatorio, largo, max }: Campo) => {
    const comunes = {
      name: nombre,
      defaultValue: inicial?.[nombre],
      maxLength: max,
      required: obligatorio,
      className: "campo mt-1 font-normal disabled:bg-fondo",
    };
    return (
      <label key={nombre} className={`text-sm font-semibold ${largo ? "sm:col-span-2" : ""}`}>
        {rotulo}
        {!obligatorio && <span className="font-normal text-tenue"> (opcional)</span>}
        {largo ? <textarea rows={3} {...comunes} /> : <input {...comunes} />}
      </label>
    );
  };

  return (
    <form
      className="tarjeta p-5"
      onSubmit={(e) => {
        e.preventDefault();
        guardar(Object.fromEntries(new FormData(e.currentTarget)) as Contenido);
      }}
    >
      <fieldset disabled={bloqueado} className="grid gap-4 sm:grid-cols-2">
        {CAMPOS.map(dibujar)}
      </fieldset>
      <fieldset disabled={bloqueado} className="mt-6 border-t border-borde pt-4">
        <legend className="sr-only">Clasificación taxonómica</legend>
        <h3 aria-hidden className="mb-3 font-bold">
          Clasificación taxonómica
        </h3>
        <div className="grid gap-4 sm:grid-cols-3">{CLASIFICACION.map(dibujar)}</div>
      </fieldset>
      {!bloqueado && (
        <button className="boton boton-rojo mt-5" disabled={guardando}>
          {guardando ? "Guardando…" : boton}
        </button>
      )}
    </form>
  );
}
