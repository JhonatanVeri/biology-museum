import Link from "next/link";
import { MarcoPublico } from "@/components/MarcoPublico";
import { idiomaActual } from "@/lib/idioma-servidor";

export default async function NoEncontrada() {
  const { t } = await idiomaActual();
  return (
    <MarcoPublico>
      <div className="mx-auto max-w-xl px-6 py-20 text-center">
        <h1 className="text-2xl font-bold text-azul">{t.noDisponible}</h1>
        <p className="mt-2 text-tenue">{t.retirada}</p>
        <Link href="/" className="boton boton-rojo mt-6">
          {t.verTodas}
        </Link>
      </div>
    </MarcoPublico>
  );
}
