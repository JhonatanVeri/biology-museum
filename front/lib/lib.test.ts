import { describe, expect, it } from "vitest";
import { mensajeDeError } from "./api";
import cargador from "./cloudinary";
import { enIdioma, TEXTOS, traducirValor } from "./idioma";
import { ubicacion } from "./museo";

describe("mensajes de error", () => {
  it("respeta el texto de la API", () => {
    expect(mensajeDeError(409, "Ya existe")).toBe("Ya existe");
  });
  it("dice qué campo falló", () => {
    const detalle = [{ loc: ["body", "fecha_colecta"], msg: "Value error, Usa AAAA" }];
    expect(mensajeDeError(422, detalle)).toBe("Revisa fecha colecta: Usa AAAA");
  });
  it("no muestra detalles de un fallo del servidor", () => {
    expect(mensajeDeError(500, undefined)).toBe("Algo falló en el servidor. Intenta de nuevo.");
  });
});

describe("idioma", () => {
  it("muestra en español lo que no está traducido", () => {
    expect(enIdioma("en", "Cóndor", "")).toBe("Cóndor");
    expect(traducirValor("Aves", "en")).toBe("Birds");
    expect(ubicacion("2", "4", "en")).toBe("Room 2, display case 4");
  });
  it("tiene los mismos textos en los dos idiomas", () => {
    expect(Object.keys(TEXTOS.en)).toEqual(Object.keys(TEXTOS.es));
  });
});

describe("fotos", () => {
  it("pide a Cloudinary el ancho justo", () => {
    const foto = "https://res.cloudinary.com/museo/image/upload/v1/a.jpg";
    expect(cargador({ src: foto, width: 320 })).toContain("f_auto,q_auto,c_limit,w_320/v1/a.jpg");
  });
});
