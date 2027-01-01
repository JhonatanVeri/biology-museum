import Image from "next/image";
import Link from "next/link";

/** Escudo y nombre. El escudo va siempre sobre fondo claro, sin efectos ni recortes. */
export function Marca({ destino = "/" }: { destino?: string }) {
  return (
    <Link href={destino} className="flex shrink-0 items-center gap-3">
      <Image src="/escudo.png" alt="Universidad de Pamplona" width={37} height={48} priority />
      <span className="menu-texto leading-tight">
        <span className="block text-sm font-bold text-azul">
          Museo de Ciencias Naturales
          <br />
          José Celestino Mutis
        </span>
        <span className="mt-0.5 block text-xs text-tenue">
          Universidad de <b>Pamplona</b>
        </span>
      </span>
    </Link>
  );
}
