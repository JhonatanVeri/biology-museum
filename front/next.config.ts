import type { NextConfig } from "next";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";
const CLERK = "https://*.clerk.accounts.dev https://*.clerk.com";

// En modo de solo aviso: se vuelve obligatoria cuando no haya avisos con las claves reales
const CONTENIDO = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' ${CLERK} https://challenges.cloudflare.com`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://res.cloudinary.com https://img.clerk.com https://tile.gbif.org https://api.gbif.org",
  `connect-src 'self' ${API} ${CLERK} https://res.cloudinary.com https://api.cloudinary.com https://api.gbif.org`,
  "worker-src 'self' blob:",
  "frame-src https://challenges.cloudflare.com",
  "object-src 'none'",
  "base-uri 'self'",
].join("; ");

const config: NextConfig = {
  images: { loader: "custom", loaderFile: "./lib/cloudinary.ts" },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Content-Security-Policy-Report-Only", value: CONTENIDO },
        ],
      },
    ];
  },
};

export default config;
