"use client";

import { Square, Volume2 } from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";

const sinCambios = () => () => {};
const hayVoz = () => "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;

/** Frases cortas: Chrome corta la lectura cuando un solo texto dura más de unos 15 segundos. */
function frases(textos: string[]): string[] {
  return textos.flatMap((t) => t.match(/[^.;\n]+[.;]?/g) ?? []).filter((f) => /\p{L}|\d/u.test(f));
}

/** Lee la ficha en voz alta con la voz del propio navegador. Si no tiene, no aparece. */
export function Escuchar({ textos }: { textos: string[] }) {
  const disponible = useSyncExternalStore(sinCambios, hayVoz, () => false);
  const [leyendo, setLeyendo] = useState(false);
  const [fallo, setFallo] = useState(false);
  // Al detener o empezar de nuevo, lo que quede de la lectura anterior ya no cuenta
  const lectura = useRef(0);

  useEffect(
    () => () => {
      lectura.current += 1;
      if (hayVoz()) speechSynthesis.cancel();
    },
    [],
  );

  if (!disponible) return null;

  function detener() {
    lectura.current += 1;
    speechSynthesis.cancel();
    setLeyendo(false);
  }

  function leer() {
    speechSynthesis.cancel();
    const esta = ++lectura.current;
    const voces = speechSynthesis.getVoices();
    const voz =
      voces.find((v) => v.lang.replace("_", "-") === "es-CO") ??
      voces.find((v) => /^es[-_](MX|US|419)/.test(v.lang)) ??
      voces.find((v) => v.lang.startsWith("es"));
    const cola = frases(textos);
    setFallo(false);
    setLeyendo(true);
    cola.forEach((texto, n) => {
      const frase = new SpeechSynthesisUtterance(texto);
      frase.lang = voz?.lang ?? "es-CO";
      if (voz) frase.voice = voz;
      frase.rate = 0.95;
      frase.onend = () => {
        if (esta === lectura.current && n === cola.length - 1) setLeyendo(false);
      };
      frase.onerror = () => {
        if (esta !== lectura.current) return;
        detener();
        setFallo(true);
      };
      speechSynthesis.speak(frase);
    });
  }

  return (
    <div>
      <button className="boton boton-rojo w-full" onClick={leyendo ? detener : leer}>
        {leyendo ? <Square size={16} aria-hidden /> : <Volume2 size={18} aria-hidden />}
        {leyendo ? "Detener" : "Escuchar esta ficha"}
      </button>
      {fallo && (
        <p role="alert" className="mt-2 text-sm text-rojo">
          Este dispositivo no pudo leer la ficha en voz alta.
        </p>
      )}
    </div>
  );
}
