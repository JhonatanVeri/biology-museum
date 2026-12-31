import { SignIn } from "@clerk/nextjs";
import type { Metadata } from "next";
import { ConClerk } from "@/components/ConClerk";
import { GaleriaIngreso } from "@/components/GaleriaIngreso";
import estilos from "@/components/ingreso.module.css";
import { Marca } from "@/components/Marca";
import { api } from "@/lib/api";

export const metadata: Metadata = { title: "Ingresar" };

export default async function Ingresar() {
  // Las fotos son un adorno: si fallan, igual se puede entrar
  const fotos = await api<string[]>("/publico/galeria").catch(() => []);
  return (
    <ConClerk>
      <div className={estilos.pagina}>
        <main className={`vidrio ${estilos.tarjeta}`}>
          <Marca />
          <SignIn fallbackRedirectUrl="/panel" />
        </main>
        <GaleriaIngreso fotos={fotos} />
      </div>
    </ConClerk>
  );
}
