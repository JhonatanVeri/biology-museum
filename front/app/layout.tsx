import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Museo de Biología · Universidad de Pamplona",
    template: "%s · Museo de Biología",
  },
  description: "Fichas taxonómicas del Museo de Biología de la Universidad de Pamplona.",
  icons: "/escudo.png",
};

export default function Raiz({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-CO">
      <body>{children}</body>
    </html>
  );
}
