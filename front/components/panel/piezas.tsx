import type { Estado } from "@/lib/tipos";

export function Titulo({ children, accion }: { children: string; accion?: React.ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-2xl font-bold text-azul">{children}</h1>
      {accion}
    </header>
  );
}

export function Cargando() {
  return (
    <p role="status" className="p-10 text-center text-tenue">
      Cargando…
    </p>
  );
}

export function Mensaje({ children }: { children: React.ReactNode }) {
  return <p className="tarjeta p-10 text-center text-tenue">{children}</p>;
}

export function Falla({ error }: { error: Error | null }) {
  if (!error) return null;
  return (
    <p role="alert" className="my-4 rounded-lg border-l-4 border-rojo bg-[#fbeced] p-3 text-sm">
      {error.message}
    </p>
  );
}

const COLORES: Record<Estado, string> = {
  publicada: "bg-biologia text-white",
  borrador: "bg-[#fff1cc] text-[#6b4a00]",
  privada: "bg-azul text-white",
  antigua: "bg-gris text-tinta",
};

export function Etiqueta({ estado }: { estado: Estado }) {
  return (
    <span className={`rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${COLORES[estado]}`}>
      {estado}
    </span>
  );
}

type Paginas = { pagina: number; total: number; porPagina: number; ir: (p: number) => void };

export function Paginacion({ pagina, total, porPagina, ir }: Paginas) {
  const paginas = Math.ceil(total / porPagina);
  if (paginas < 2) return null;
  return (
    <nav aria-label="Páginas" className="mt-6 flex items-center justify-center gap-4 text-sm">
      <button className="boton boton-claro" disabled={pagina === 1} onClick={() => ir(pagina - 1)}>
        Anterior
      </button>
      <span>
        Página {pagina} de {paginas}
      </span>
      <button
        className="boton boton-claro"
        disabled={pagina >= paginas}
        onClick={() => ir(pagina + 1)}
      >
        Siguiente
      </button>
    </nav>
  );
}
