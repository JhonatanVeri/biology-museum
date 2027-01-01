"use client";

import { ArrowRight, Check, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { enIdioma } from "@/lib/idioma";
import { ubicacion } from "@/lib/museo";
import type { ParadaPublica, RecorridoPublico } from "@/lib/tipos";
import { Foto } from "./Foto";
import { useIdioma } from "./Idioma";

/** Parada actual y qué respondió en cada una, por código de ficha. */
type Avance = { parada: number; respuestas: Record<string, number> };

const clave = (codigo: string) => `recorrido:${codigo}`;

/** El avance dura lo que dure la pestaña, por si se recarga o se abre una ficha. */
function leerAvance(codigo: string): Avance | null {
  try {
    const a = JSON.parse(sessionStorage.getItem(clave(codigo)) ?? "null");
    return Number.isInteger(a?.parada) && a.respuestas ? a : null;
  } catch {
    return null;
  }
}

function guardarAvance(codigo: string, avance: Avance | null) {
  try {
    if (avance) sessionStorage.setItem(clave(codigo), JSON.stringify(avance));
    else sessionStorage.removeItem(clave(codigo));
  } catch {
    // Navegación privada sin almacenamiento: el recorrido funciona, sin recordar el avance
  }
}

/** Cada inicio y cada final cuentan una vez por pestaña, aunque se recargue o se repita. */
function yaContado(codigo: string, termino: boolean): boolean {
  const marca = `contado:${codigo}:${termino}`;
  try {
    if (sessionStorage.getItem(marca)) return true;
    sessionStorage.setItem(marca, "1");
  } catch {
    // Sin almacenamiento se cuenta igual; el servidor tiene su propio límite
  }
  return false;
}

export function SeguirRecorrido({ recorrido }: { recorrido: RecorridoPublico }) {
  const { codigo, paradas } = recorrido;
  const [avance, setAvance] = useState<Avance | null>(null);
  const { idioma, t } = useIdioma();
  const titulo = useRef<HTMLHeadingElement>(null);
  const parada = avance?.parada;

  // Al cambiar de parada, el foco y la vista vuelven arriba
  useEffect(() => {
    if (parada === undefined) return;
    titulo.current?.focus({ preventScroll: true });
    scrollTo({ top: 0 });
  }, [parada]);

  const contar = (termino: boolean) => {
    if (yaContado(codigo, termino)) return;
    const ruta = `/publico/recorridos/${codigo}/eventos`;
    api(ruta, { metodo: "POST", cuerpo: { termino } }).catch(() => {});
  };
  const pasar = (nuevo: Avance) => {
    setAvance(nuevo);
    guardarAvance(codigo, nuevo);
  };

  function empezar() {
    const previo = leerAvance(codigo);
    if (previo && previo.parada > 0 && previo.parada < paradas.length) return pasar(previo);
    contar(false);
    pasar({ parada: 0, respuestas: {} });
  }

  function seguir(a: Avance) {
    const siguiente = a.parada + 1;
    if (siguiente < paradas.length) return pasar({ ...a, parada: siguiente });
    contar(true);
    setAvance({ ...a, parada: siguiente });
    guardarAvance(codigo, null);
  }

  if (!avance) {
    return (
      <section className="mx-auto max-w-2xl px-4 pt-8 sm:pt-12">
        <div className="tarjeta overflow-hidden">
          <div className="relative aspect-video">
            <Foto
              url={paradas.find((p) => p.imagen)?.imagen ?? undefined}
              alt=""
              tamanos="(min-width: 700px) 670px, 100vw"
              prioridad
            />
          </div>
          <div className="p-6 sm:p-8">
            <p className="text-sm font-semibold text-biologia">
              {t.recorridoDe} {paradas.length} {paradas.length === 1 ? t.parada : t.paradas}
            </p>
            <h1 className="mt-2 text-2xl sm:text-3xl font-bold text-azul">
              {enIdioma(idioma, recorrido.nombre, recorrido.nombre_en)}
            </h1>
            {recorrido.descripcion && (
              <p className="mt-4 whitespace-pre-line">
                {enIdioma(idioma, recorrido.descripcion, recorrido.descripcion_en)}
              </p>
            )}
            <button className="boton boton-rojo mt-6 w-full text-base" onClick={empezar}>
              {t.empezar} <ArrowRight size={18} aria-hidden />
            </button>
          </div>
        </div>
      </section>
    );
  }

  if (avance.parada >= paradas.length) {
    const preguntas = paradas.filter((p) => p.pregunta);
    const aciertos = preguntas.filter((p) => avance.respuestas[p.codigo] === p.correcta).length;
    return (
      <section className="mx-auto max-w-2xl px-4 pt-6 text-center sm:pt-10">
        <div className="tarjeta p-8">
          <h1 ref={titulo} tabIndex={-1} className="text-3xl font-bold text-azul outline-none">
            {t.terminaste}
          </h1>
          {preguntas.length > 0 && (
            <p className="mt-4 text-lg">
              {t.acertaste} <b>{aciertos}</b> {t.de} <b>{preguntas.length}</b>{" "}
              {preguntas.length === 1 ? t.pregunta : t.preguntas}.
            </p>
          )}
          <div className="mt-6 grid gap-2 sm:grid-cols-2">
            <button className="boton boton-claro" onClick={() => setAvance(null)}>
              {t.repetir}
            </button>
            <Link href="/recorridos" className="boton boton-rojo">
              {t.otrosRecorridos}
            </Link>
          </div>
        </div>
      </section>
    );
  }

  const p = paradas[avance.parada];
  const respuesta = avance.respuestas[p.codigo];
  const ultima = avance.parada === paradas.length - 1;
  return (
    <section className="mx-auto max-w-2xl px-4 pt-8">
      <p className="mb-2 text-sm font-semibold text-tenue">
        {t.paradaNumero} {avance.parada + 1} {t.de} {paradas.length}
      </p>
      <div className="mb-4 flex gap-1" aria-hidden>
        {paradas.map((x, n) => (
          <span
            key={x.codigo}
            className={`h-2 flex-1 rounded-full ${n <= avance.parada ? "bg-rojo" : "bg-gris"}`}
          />
        ))}
      </div>
      <div className="tarjeta overflow-hidden">
        <div className="relative aspect-[4/3]">
          <Foto
            key={p.codigo}
            url={p.imagen ?? undefined}
            alt={enIdioma(idioma, p.nombre_comun, p.nombre_comun_en)}
            tamanos="(min-width: 700px) 670px, 100vw"
            prioridad
            completa
          />
        </div>
        <div className="p-6">
          <h1 ref={titulo} tabIndex={-1} className="text-2xl font-bold text-azul outline-none">
            {enIdioma(idioma, p.nombre_comun, p.nombre_comun_en)}
          </h1>
          <p className="italic text-tenue">{p.nombre_cientifico}</p>
          <p className="mt-4">
            {t.buscaEjemplar}{" "}
            {(p.sala || p.vitrina) && <b>{ubicacion(p.sala, p.vitrina, idioma)}. </b>}
            <Link
              href={`/fichas/${p.codigo}`}
              target="_blank"
              className="font-semibold text-azul underline underline-offset-4"
            >
              {t.verFicha}
            </Link>
          </p>
          {p.pregunta && (
            <Trivia
              key={p.codigo}
              parada={p}
              respuesta={respuesta}
              responder={(n) =>
                pasar({ ...avance, respuestas: { ...avance.respuestas, [p.codigo]: n } })
              }
            />
          )}
          <button
            className="boton boton-rojo mt-6 w-full text-base"
            disabled={Boolean(p.pregunta) && respuesta === undefined}
            onClick={() => seguir(avance)}
          >
            {ultima ? t.terminar : t.siguienteParada} <ArrowRight size={18} aria-hidden />
          </button>
        </div>
      </div>
    </section>
  );
}

type PropsTrivia = {
  parada: ParadaPublica;
  respuesta: number | undefined;
  responder: (n: number) => void;
};

function Trivia({ parada: p, respuesta, responder }: PropsTrivia) {
  const respondida = respuesta !== undefined;
  const { idioma, t } = useIdioma();
  const acerto = respuesta === p.correcta;
  return (
    <div className="mt-6 border-t border-borde pt-6">
      <h2 className="text-lg font-bold">{enIdioma(idioma, p.pregunta, p.pregunta_en)}</h2>
      <ul className="mt-4 grid gap-2">
        {p.opciones.map((opcion, n) => {
          const correcta = respondida && n === p.correcta;
          const equivocada = respondida && n === respuesta && !acerto;
          return (
            <li key={n}>
              <button
                disabled={respondida}
                onClick={() => responder(n)}
                className={`flex min-h-12 w-full items-center justify-between gap-3 rounded-lg border px-4 py-2 text-left ${
                  correcta
                    ? "border-biologia bg-biologia text-white"
                    : equivocada
                      ? "border-rojo bg-[#fbeced]"
                      : "border-[#8c96a3] bg-white enabled:hover:border-azul enabled:hover:bg-fondo"
                }`}
              >
                {enIdioma(idioma, opcion, p.opciones_en[n] ?? "")}
                {correcta && <Check size={18} className="shrink-0" aria-label={t.correcta} />}
                {equivocada && <X size={18} className="shrink-0" aria-label={t.tuRespuesta} />}
              </button>
            </li>
          );
        })}
      </ul>
      <p role="status" className="mt-4">
        {respondida && (
          <>
            <b>{acerto ? t.acierto : t.fallo}</b>{" "}
            {enIdioma(idioma, p.explicacion, p.explicacion_en)}
          </>
        )}
      </p>
    </div>
  );
}
