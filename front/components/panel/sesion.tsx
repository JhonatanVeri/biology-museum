"use client";

import { useAuth } from "@clerk/nextjs";
import { createContext, use, useCallback } from "react";
import { api } from "@/lib/api";
import type { Cuenta } from "@/lib/tipos";

export const CuentaContext = createContext<Cuenta | null>(null);

export function useCuenta(): Cuenta {
  const cuenta = use(CuentaContext);
  if (!cuenta) throw new Error("useCuenta solo funciona dentro del panel");
  return cuenta;
}

/** Llama a la API con la sesión actual. Clerk renueva el token cuando hace falta. */
export function useApi() {
  const { getToken } = useAuth();
  return useCallback(
    async <T,>(ruta: string, metodo?: string, cuerpo?: unknown) =>
      api<T>(ruta, { metodo, cuerpo, token: await getToken() }),
    [getToken],
  );
}
