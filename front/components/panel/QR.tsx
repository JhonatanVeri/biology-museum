import type { EtiquetaQR } from "@/lib/tipos";

/** El SVG lo genera nuestra API a partir del código de la ficha, sin texto escrito por usuarios. */
type Props = { etiqueta: Pick<EtiquetaQR, "nombre_comun" | "svg">; className?: string };

export function QR({ etiqueta, className }: Props) {
  return (
    <div
      role="img"
      aria-label={`Código QR de ${etiqueta.nombre_comun}`}
      className={`[&>svg]:block [&>svg]:w-full ${className ?? ""}`}
      dangerouslySetInnerHTML={{ __html: etiqueta.svg }}
    />
  );
}

/** Un QR impreso con una dirección local no le abre a nadie. */
export function AvisoLocal({ direccion }: { direccion: string }) {
  if (!/^https?:\/\/(localhost|127\.0\.0\.1)/.test(direccion)) return null;
  return (
    <p className="rounded-lg border-l-4 border-[#b07a00] bg-[#fff1cc] p-3 text-sm print:hidden">
      Estos QR son de prueba: solo abren en este computador. No los imprimas hasta configurar{" "}
      <code>SITIO_URL</code> con la dirección definitiva.
    </p>
  );
}
