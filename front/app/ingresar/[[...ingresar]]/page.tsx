import { SignIn } from "@clerk/nextjs";
import type { Metadata } from "next";
import { ConClerk } from "@/components/ConClerk";
import estilos from "@/components/ingreso.module.css";
import { Marca } from "@/components/Marca";

export const metadata: Metadata = { title: "Ingresar" };

export default function Ingresar() {
  return (
    <ConClerk>
      <div className={estilos.pagina}>
        <main className={`vidrio ${estilos.tarjeta}`}>
          <Marca />
          <SignIn fallbackRedirectUrl="/panel" />
        </main>
      </div>
    </ConClerk>
  );
}
