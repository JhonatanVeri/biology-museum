import Link from "next/link";
import { Marca } from "./Marca";

export function MarcoPublico({ children }: { children: React.ReactNode }) {
  return (
    <div className="ambiente flex min-h-dvh flex-col">
      <header className="vidrio-barra top-0 z-10 border-t-4 border-t-rojo sm:sticky">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 px-4 py-4 sm:px-6">
          <Marca />
          <nav aria-label="Principal" className="-mx-2 flex text-sm font-semibold text-azul">
            <Link href="/" className="flex min-h-11 items-center px-2 hover:text-rojo">
              Especies
            </Link>
            <Link href="/recorridos" className="flex min-h-11 items-center px-2 hover:text-rojo">
              Recorridos
            </Link>
          </nav>
        </div>
      </header>
      <main className="flex-1">{children}</main>
      <footer className="mt-24 border-t border-borde bg-white/72">
        <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-4 px-4 py-8 text-sm text-tenue sm:px-6">
          <p>Programa de Biología, Universidad de Pamplona</p>
          <Link href="/panel" className="font-semibold text-azul underline-offset-4 hover:underline">
            Ingreso para administradores
          </Link>
        </div>
      </footer>
    </div>
  );
}
