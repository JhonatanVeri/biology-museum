import { esES } from "@clerk/localizations";
import { ClerkProvider } from "@clerk/nextjs";
import { Marca } from "./Marca";

/** Envuelve solo el ingreso y el panel, para que el catálogo no dependa de Clerk. */
export function ConClerk({ children }: { children: React.ReactNode }) {
  if (!process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) {
    return (
      <main className="mx-auto grid min-h-dvh max-w-lg content-center gap-4 p-6">
        <Marca />
        <h1 className="text-2xl font-bold text-azul">Falta configurar Clerk</h1>
        <p>
          El panel necesita las claves de Clerk para iniciar sesión. Agrégalas al archivo{" "}
          <code>.env</code> como explica el README y reinicia el front.
        </p>
      </main>
    );
  }
  return (
    <ClerkProvider localization={esES} appearance={{ variables: { colorPrimary: "#99000A" } }}>
      {children}
    </ClerkProvider>
  );
}
