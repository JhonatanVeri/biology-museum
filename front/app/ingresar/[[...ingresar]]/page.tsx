import { SignIn } from "@clerk/nextjs";
import type { Metadata } from "next";
import { ConClerk } from "@/components/ConClerk";
import { Marca } from "@/components/Marca";

export const metadata: Metadata = { title: "Ingresar" };

export default function Ingresar() {
  return (
    <ConClerk>
      <main className="grid min-h-dvh place-content-center justify-items-center gap-6 p-4">
        <Marca />
        <SignIn fallbackRedirectUrl="/panel" />
      </main>
    </ConClerk>
  );
}
