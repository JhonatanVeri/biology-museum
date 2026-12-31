"use client";

import type { Contenido } from "@/lib/tipos";

type Campo = {
  nombre: keyof Contenido;
  rotulo: string;
  obligatorio?: true;
  largo?: true;
  max: number;
  ejemplo?: string;
};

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

const EJEMPLAR: Campo[] = [
  { nombre: "sala", rotulo: "Sala", max: 80 },
  { nombre: "vitrina", rotulo: "Vitrina", max: 80 },
  { nombre: "numero_catalogo", rotulo: "Número de catálogo", max: 80 },
  { nombre: "fecha_colecta", rotulo: "Fecha de colecta", max: 10, ejemplo: "AAAA-MM-DD o solo el año" },
  { nombre: "colector", rotulo: "Colector", max: 160 },
  { nombre: "lugar_colecta", rotulo: "Lugar de colecta", largo: true, max: 5000 },
];

const DIVULGACION: Campo[] = [
  { nombre: "resumen_sencillo", rotulo: "En palabras sencillas", largo: true, max: 5000 },
  { nombre: "nombre_comun_en", rotulo: "Nombre común en inglés", max: 160 },
  { nombre: "resumen_sencillo_en", rotulo: "En palabras sencillas (inglés)", largo: true, max: 5000 },
  { nombre: "area_distribucion_en", rotulo: "Área de distribución en inglés", largo: true, max: 5000 },
];

type Props = {
  inicial?: Contenido;
  guardar: (datos: Contenido) => void;
  guardando: boolean;
  boton: string;
  bloqueado?: boolean;
};

export function FormularioFicha({ inicial, guardar, guardando, boton, bloqueado }: Props) {
  const dibujar = ({ nombre, rotulo, obligatorio, largo, max, ejemplo }: Campo) => {
    const comunes = {
      name: nombre,
      defaultValue: inicial?.[nombre],
      maxLength: max,
      placeholder: ejemplo,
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
      <fieldset disabled={bloqueado} className="mt-6 border-t border-borde pt-4">
        <legend className="sr-only">Ejemplar del museo</legend>
        <h3 aria-hidden className="mb-2 font-bold">
          Ejemplar del museo
        </h3>
        <p className="mb-4 text-sm text-tenue">
          El lugar de colecta no se publica si la especie está amenazada.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">{EJEMPLAR.map(dibujar)}</div>
      </fieldset>
      <fieldset disabled={bloqueado} className="mt-6 border-t border-borde pt-4">
        <legend className="sr-only">Para el público</legend>
        <h3 aria-hidden className="mb-2 font-bold">
          Para el público
        </h3>
        <p className="mb-4 text-sm text-tenue">
          Un texto corto para colegios y visitantes. Lo que no tenga inglés se muestra en español.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">{DIVULGACION.map(dibujar)}</div>
      </fieldset>
      {!bloqueado && (
        <button className="boton boton-rojo mt-5" disabled={guardando}>
          {guardando ? "Guardando…" : boton}
        </button>
      )}
    </form>
  );
}
