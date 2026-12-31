import Link from "next/link";
import { MarcoPublico } from "@/components/MarcoPublico";

export default function NoEncontrada() {
  return (
    <MarcoPublico>
      <div className="mx-auto max-w-xl px-6 py-20 text-center">
        <h1 className="text-2xl font-bold text-azul">Esta página no está disponible</h1>
        <p className="mt-2 text-tenue">Es posible que el museo la haya retirado del catálogo.</p>
        <Link href="/" className="boton boton-rojo mt-6">
          Ver todas las especies
        </Link>
      </div>
    </MarcoPublico>
  );
}
