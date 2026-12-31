import type { Contenido } from "./tipos";

/** Por ejemplo: «Reino Animalia, filo Chordata, clase Aves». */
export function clasificacion(f: Contenido, idioma: "es" | "en" = "es"): string {
  const nombres =
    idioma === "en"
      ? ["kingdom", "phylum", "class", "order", "family", "genus"]
      : ["reino", "filo", "clase", "orden", "familia", "género"];
  const rangos = [
    [nombres[0], f.reino],
    [nombres[1], f.filo],
    [nombres[2], f.clase],
    [nombres[3], f.orden],
    [nombres[4], f.familia],
    [nombres[5], f.genero],
  ];
  const texto = rangos
    .filter(([, valor]) => valor)
    .map(([rango, valor]) => `${rango} ${valor}`)
    .join(", ");
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}
