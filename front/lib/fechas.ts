const ZONA = "America/Bogota";

export const fecha = (iso: string) =>
  new Date(iso).toLocaleDateString("es-CO", { dateStyle: "long", timeZone: ZONA });

export const fechaHora = (iso: string) =>
  new Date(iso).toLocaleString("es-CO", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: ZONA,
  });
