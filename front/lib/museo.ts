export const MUSEO = "Museo de Ciencias Naturales José Celestino Mutis";
export const UNIVERSIDAD = "Universidad de Pamplona";

/** Por ejemplo: «Sala 2, vitrina 4». */
export function ubicacion(sala: string, vitrina: string): string {
  const texto = [sala && `sala ${sala}`, vitrina && `vitrina ${vitrina}`].filter(Boolean).join(", ");
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}
