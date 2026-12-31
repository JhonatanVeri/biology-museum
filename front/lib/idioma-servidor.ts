import { cookies } from "next/headers";
import { GALLETA_IDIOMA, type Idioma, TEXTOS } from "./idioma";

export async function idiomaActual() {
  const idioma: Idioma = (await cookies()).get(GALLETA_IDIOMA)?.value === "en" ? "en" : "es";
  return { idioma, t: TEXTOS[idioma] };
}
