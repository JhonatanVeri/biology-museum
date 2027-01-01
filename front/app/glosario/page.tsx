import type { Metadata } from "next";
import { MarcoPublico } from "@/components/MarcoPublico";
import { idiomaActual } from "@/lib/idioma-servidor";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await idiomaActual();
  return { title: t.glosario, description: t.glosarioResumen };
}

type Termino = { es: [string, string]; en: [string, string] };

const TERMINOS: Termino[] = [
  {
    es: ["Especie", "Grupo de seres vivos que pueden reproducirse entre sí y tener crías fértiles."],
    en: ["Species", "A group of living things that can breed together and have fertile offspring."],
  },
  {
    es: ["Nombre científico", "El nombre en latín que usan los científicos de todo el mundo: primero el género y luego la especie."],
    en: ["Scientific name", "The Latin name scientists use worldwide: first the genus, then the species."],
  },
  {
    es: ["Clasificación taxonómica", "La forma de ordenar los seres vivos en grupos cada vez más pequeños: reino, filo, clase, orden, familia y género."],
    en: ["Taxonomic classification", "The way living things are sorted into smaller and smaller groups: kingdom, phylum, class, order, family and genus."],
  },
  {
    es: ["Área de distribución", "Los lugares del mundo donde vive la especie de forma natural."],
    en: ["Range", "The places in the world where the species lives naturally."],
  },
  {
    es: ["Endémica", "Que solo vive en una región: si desaparece allí, desaparece del mundo."],
    en: ["Endemic", "Found in only one region: if it disappears there, it is gone for good."],
  },
  {
    es: ["Preocupación menor", "La especie es abundante y no corre un riesgo cercano de desaparecer."],
    en: ["Least concern", "The species is common and not at near-term risk of disappearing."],
  },
  {
    es: ["Casi amenazada", "Todavía no está en peligro, pero podría estarlo pronto."],
    en: ["Near threatened", "Not yet in danger, but it could be soon."],
  },
  {
    es: ["Vulnerable", "Corre un riesgo alto de desaparecer en estado silvestre."],
    en: ["Vulnerable", "At high risk of disappearing in the wild."],
  },
  {
    es: ["En peligro", "Corre un riesgo muy alto de desaparecer en estado silvestre."],
    en: ["Endangered", "At very high risk of disappearing in the wild."],
  },
  {
    es: ["En peligro crítico", "Le queda muy poco para desaparecer en estado silvestre."],
    en: ["Critically endangered", "Very close to disappearing in the wild."],
  },
  {
    es: ["Colecta", "Cuándo, dónde y quién obtuvo el ejemplar que hoy está en el museo."],
    en: ["Collection", "When, where and by whom the museum specimen was obtained."],
  },
];

export default async function Glosario() {
  const { idioma, t } = await idiomaActual();
  return (
    <MarcoPublico>
      <div className="mx-auto max-w-3xl px-4 pt-12 sm:px-6">
        <h1 className="text-3xl font-bold tracking-tight text-azul">{t.glosario}</h1>
        <dl className="tarjeta mt-8 px-6 sm:px-8">
          {TERMINOS.map((x) => (
            <div key={x.es[0]} className="border-b border-borde py-6 last:border-0">
              <dt className="font-bold text-biologia">{x[idioma][0]}</dt>
              <dd className="mt-2">{x[idioma][1]}</dd>
            </div>
          ))}
        </dl>
      </div>
    </MarcoPublico>
  );
}
