/** Pide a Cloudinary cada foto en el tamaño y formato justos. Lo demás se sirve tal cual. */
export default function cargador({ src, width }: { src: string; width: number }): string {
  const corte = "/image/upload/";
  if (!src.startsWith("https://res.cloudinary.com/") || !src.includes(corte)) {
    return `${src}?w=${width}`;
  }
  return src.replace(corte, `${corte}f_auto,q_auto,c_limit,w_${width}/`);
}
