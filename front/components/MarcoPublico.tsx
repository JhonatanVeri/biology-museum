import Link from "next/link";
import { idiomaActual } from "@/lib/idioma-servidor";
import { CambiarIdioma, ProveedorIdioma } from "./Idioma";
import { Marca } from "./Marca";
import { SinInternet } from "./SinInternet";

export async function MarcoPublico({ children }: { children: React.ReactNode }) {
  const { idioma, t } = await idiomaActual();
  return (
    <ProveedorIdioma idioma={idioma}>
    <div lang={idioma} className="ambiente flex min-h-dvh flex-col">
      <SinInternet />
      <header className="vidrio-barra top-0 z-10 border-t-4 border-t-rojo sm:sticky">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 px-4 py-4 sm:px-6">
          <Marca />
          <nav aria-label={t.navegacion} className="-mx-2 flex text-sm font-semibold text-azul">
            <Link href="/" className="flex min-h-11 items-center px-2 hover:text-rojo">
              {t.especies}
            </Link>
            <Link href="/recorridos" className="flex min-h-11 items-center px-2 hover:text-rojo">
              {t.recorridos}
            </Link>
            <Link href="/glosario" className="flex min-h-11 items-center px-2 hover:text-rojo">
              {t.glosario}
            </Link>
            <CambiarIdioma />
          </nav>
        </div>
      </header>
      <main className="flex-1">{children}</main>
      <footer className="mt-24 border-t border-borde bg-white/72">
        <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-4 px-4 py-8 text-sm text-tenue sm:px-6">
          <p>{t.programa}</p>
          <Link href="/panel" className="font-semibold text-azul underline-offset-4 hover:underline">
            {t.ingreso}
          </Link>
        </div>
      </footer>
    </div>
    </ProveedorIdioma>
  );
}
