import type { Metadata } from "next";
import { MUSEO, UNIVERSIDAD } from "@/lib/museo";
import { SITIO } from "@/lib/sitio";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(SITIO),
  openGraph: { siteName: MUSEO, locale: "es_CO", images: ["/escudo.png"] },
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
