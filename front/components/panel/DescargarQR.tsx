"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { Download } from "lucide-react";
import { guardarArchivo } from "@/lib/descargas";
import type { EtiquetaQR } from "@/lib/tipos";
import { Falla } from "./piezas";
import { AvisoLocal, QR } from "./QR";
import { useApi } from "./sesion";

const LADO_PNG = 1200;

/** Un SVG suelto necesita su espacio de nombres, y tamaño para poder dibujarlo. */
function archivoSvg(svg: string): Blob {
  const raiz = new DOMParser().parseFromString(svg, "text/html").querySelector("svg")!;
  raiz.setAttribute("width", String(LADO_PNG));
  raiz.setAttribute("height", String(LADO_PNG));
  return new Blob([new XMLSerializer().serializeToString(raiz)], { type: "image/svg+xml" });
}

async function archivoPng(svg: string): Promise<Blob> {
  const url = URL.createObjectURL(archivoSvg(svg));
  try {
    const imagen = new Image();
    imagen.src = url;
    await imagen.decode();
    const lienzo = document.createElement("canvas");
    lienzo.width = lienzo.height = LADO_PNG;
    const pincel = lienzo.getContext("2d")!;
    pincel.imageSmoothingEnabled = false;
    pincel.drawImage(imagen, 0, 0, LADO_PNG, LADO_PNG);
    return await new Promise((listo, falla) =>
      lienzo.toBlob((b) => (b ? listo(b) : falla(new Error("No se pudo crear la imagen.")))),
    );
  } finally {
    URL.revokeObjectURL(url);
  }
}

type Tarjeta = { codigo: string; nombre: string; direccion: string; svg: string };

export function TarjetaQR({ codigo, nombre, direccion, svg }: Tarjeta) {
  const bajar = useMutation({
    mutationFn: async (formato: "png" | "svg") =>
      guardarArchivo(
        formato === "png" ? await archivoPng(svg) : archivoSvg(svg),
        `qr-${codigo}.${formato}`,
      ),
  });
  return (
    <section className="tarjeta grid gap-3 p-4">
      <h2 className="font-bold">Código QR</h2>
      <Falla error={bajar.error} />
      <QR etiqueta={{ nombre_comun: nombre, svg }} className="mx-auto w-44" />
      <AvisoLocal direccion={direccion} />
      <div className="grid grid-cols-2 gap-2">
        {(["png", "svg"] as const).map((formato) => (
          <button
            key={formato}
            className="boton boton-claro"
            aria-label={`Descargar QR en ${formato.toUpperCase()}`}
            onClick={() => bajar.mutate(formato)}
          >
            <Download size={16} aria-hidden /> {formato.toUpperCase()}
          </button>
        ))}
      </div>
    </section>
  );
}

export function DescargarQR({ codigo }: { codigo: string }) {
  const llamar = useApi();
  const { data, error } = useQuery({
    queryKey: ["etiquetas", codigo],
    queryFn: () => llamar<EtiquetaQR[]>(`/fichas/etiquetas?codigo=${codigo}`),
  });
  const etiqueta = data?.[0];
  if (!etiqueta) return <Falla error={error} />;
  return <TarjetaQR {...etiqueta} nombre={etiqueta.nombre_comun} />;
}
