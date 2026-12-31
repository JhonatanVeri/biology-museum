import type { Metadata } from "next";
import { MUSEO, UNIVERSIDAD } from "@/lib/museo";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: `${MUSEO} · ${UNIVERSIDAD}`,
    template: "%s · Museo José Celestino Mutis",
  },
  description: `Fichas taxonómicas del ${MUSEO} de la ${UNIVERSIDAD}.`,
  icons: "/escudo.png",
};

export default function Raiz({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-CO">
      <body>{children}</body>
    </html>
  );
}
