export const MUSEO = "Museo de Ciencias Naturales José Celestino Mutis";
export const UNIVERSIDAD = "Universidad de Pamplona";
// Los mismos límites que aplica la API
export const MAXIMO_FOTOS_PORTADA = 12;
export const DIAS_PAPELERA = 30;

/** Por ejemplo: «Sala 2, vitrina 4». */
export function ubicacion(sala: string, vitrina: string, idioma: "es" | "en" = "es"): string {
  const [s, v] = idioma === "en" ? ["room", "display case"] : ["sala", "vitrina"];
  const texto = [sala && `${s} ${sala}`, vitrina && `${v} ${vitrina}`].filter(Boolean).join(", ");
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}
