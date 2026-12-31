"use client";

import { redirect } from "next/navigation";
import { useCuenta } from "@/components/panel/sesion";

export default function Inicio() {
  redirect(useCuenta().rol === "admin" ? "/panel/fichas" : "/panel/sistema");
}
