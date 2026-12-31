import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { type NextFetchEvent, type NextRequest, NextResponse } from "next/server";

const esPanel = createRouteMatcher(["/panel(.*)"]);
const conClerk = clerkMiddleware(async (auth, peticion) => {
  if (esPanel(peticion)) await auth.protect();
});

// Sin claves, el panel muestra qué falta configurar; los datos los protege siempre la API
export default function proxy(peticion: NextRequest, evento: NextFetchEvent) {
  if (!process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) return NextResponse.next();
  return conClerk(peticion, evento);
}

// El catálogo público no pasa por Clerk
export const config = { matcher: ["/panel/:path*", "/ingresar/:path*"] };
