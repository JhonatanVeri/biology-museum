"use client";

import { Download } from "lucide-react";
import { useState } from "react";
import { descargar } from "@/lib/descargas";
import { useIdioma } from "./Idioma";

const NOMBRES = { pdf: "PDF", imagen: "Imagen", word: "Word", excel: "Excel" };
export type Formato = keyof typeof NOMBRES;

type Props = {
  ruta: string;
  formatos: Formato[];
  token?: () => Promise<string | null>;
  /** Solo en el sitio público: cambia con cada edición, para no recibir una copia vieja. */
  version?: string;
};

export function Descargas({ ruta, formatos, token, version }: Props) {
  const [bajando, setBajando] = useState<Formato>();
  const [error, setError] = useState("");
  const { idioma, t } = useIdioma();
  const nombre = (f: Formato) => (f === "imagen" ? t.imagen : NOMBRES[f]);

  async function bajar(formato: Formato) {
    setBajando(formato);
    setError("");
    try {
      const consulta = version ? `?idioma=${idioma}&v=${encodeURIComponent(version)}` : "";
      await descargar(`${ruta}/descargas/${formato}${consulta}`, await token?.());
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo descargar. Intenta de nuevo.");
    } finally {
      setBajando(undefined);
    }
  }

  return (
    <div>
      <div className="grid grid-cols-2 gap-2">
        {formatos.map((f) => (
          <button
            key={f}
            className="boton boton-claro"
            aria-label={`${t.descargar} ${nombre(f)}`}
            disabled={bajando !== undefined}
            onClick={() => bajar(f)}
          >
            <Download size={16} aria-hidden /> {bajando === f ? t.creando : nombre(f)}
          </button>
        ))}
      </div>
      {error && (
        <p role="alert" className="mt-2 text-sm text-rojo">
          {error}
        </p>
      )}
    </div>
  );
}
