import type { Contenido } from "./tipos";

/** Por ejemplo: «Reino Animalia, filo Chordata, clase Aves». */
export function clasificacion(f: Contenido): string {
  const rangos = [
    ["reino", f.reino],
    ["filo", f.filo],
    ["clase", f.clase],
    ["orden", f.orden],
    ["familia", f.familia],
    ["género", f.genero],
  ];
  const texto = rangos
    .filter(([, valor]) => valor)
    .map(([rango, valor]) => `${rango} ${valor}`)
    .join(", ");
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}
