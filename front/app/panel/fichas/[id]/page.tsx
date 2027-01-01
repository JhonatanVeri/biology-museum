"use client";

import { useAuth } from "@clerk/nextjs";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { Descargas } from "@/components/Descargas";
import { FormularioFicha } from "@/components/panel/FormularioFicha";
import { Fotos } from "@/components/panel/Fotos";
import { Cargando, Etiqueta, Falla, Titulo } from "@/components/panel/piezas";
import { DescargarQR } from "@/components/panel/DescargarQR";
import { useApi } from "@/components/panel/sesion";
import { fechaHora } from "@/lib/fechas";
import { DIAS_PAPELERA } from "@/lib/museo";
import type { Contenido, FichaAdmin } from "@/lib/tipos";

export default function Ficha() {
  const { id } = useParams<{ id: string }>();
  const llamar = useApi();
  const { getToken } = useAuth();
  const cache = useQueryClient();
  const router = useRouter();
  const [elegida, setElegida] = useState<number>();
  const [guardada, setGuardada] = useState(false);

  const { data: ficha, error } = useQuery({
    queryKey: ["ficha", id],
    queryFn: () => llamar<FichaAdmin>(`/fichas/${id}`),
  });

  const actualizar = (nueva: FichaAdmin) => {
    cache.setQueryData(["ficha", id], nueva);
    cache.invalidateQueries({ queryKey: ["fichas"] });
    cache.invalidateQueries({ queryKey: ["auditoria"] });
  };
  const accion = useMutation({
    mutationFn: (a: { ruta: string; metodo: string; cuerpo?: Contenido }) =>
      llamar<FichaAdmin>(`/fichas/${id}/versiones${a.ruta}`, a.metodo, a.cuerpo),
    onMutate: () => setGuardada(false),
    onSuccess: (nueva, a) => {
      actualizar(nueva);
      setGuardada(a.metodo === "PUT");
      if (a.ruta === "") setElegida(nueva.versiones[0].numero);
    },
  });
  const eliminar = useMutation({
    mutationFn: () => llamar(`/fichas/${id}`, "DELETE"),
    onSuccess: () => {
      cache.invalidateQueries({ queryKey: ["fichas"] });
      router.replace("/panel/fichas");
    },
  });

  if (error) return <Falla error={error} />;
  if (!ficha) return <Cargando />;

  // Se abre lo que hay por trabajar: el borrador o, si no hay, la versión vigente
  const version =
    ficha.versiones.find((v) => v.numero === elegida) ??
    ficha.versiones.find((v) => v.estado === "borrador") ??
    ficha.versiones.find((v) => v.estado !== "antigua") ??
    ficha.versiones[0];
  const ruta = `/${version.numero}`;
  const ocupado = accion.isPending || eliminar.isPending;
  const publicada = ficha.versiones.some((v) => v.estado === "publicada");
  const cambiar = (estado: "publicada" | "privada") =>
    accion.mutate({ ruta: `${ruta}/${estado}`, metodo: "POST" });

  return (
    <div className="max-w-6xl">
      <Titulo
        accion={
          publicada && (
            <Link href={`/fichas/${ficha.codigo}`} target="_blank" className="boton boton-claro">
              Ver en el catálogo
            </Link>
          )
        }
      >
        {version.nombre_comun}
      </Titulo>
      <Falla error={accion.error ?? eliminar.error} />
      <div className="grid items-start gap-5 xl:grid-cols-[1fr_18rem]">
        <div className="grid gap-5">
          {version.estado === "antigua" && (
            <p className="rounded-lg bg-gris p-3 text-sm">
              Esta versión es antigua y no se edita. Puedes volver a publicarla.
            </p>
          )}
          <FormularioFicha
            key={version.numero}
            inicial={version}
            boton="Guardar cambios"
            bloqueado={version.estado === "antigua"}
            guardando={ocupado}
            guardar={async (cuerpo, base) => {
              const destino = base ? `${ruta}?base=${base}` : ruta;
              const nueva = await accion.mutateAsync({ ruta: destino, metodo: "PUT", cuerpo });
              return nueva.versiones.find((v) => v.numero === version.numero)?.huella;
            }}
          />
          <p role="status" className="-mt-2 text-sm font-semibold text-biologia empty:hidden">
            {guardada && "Cambios guardados."}
          </p>
          <Fotos
            key={`fotos-${version.numero}`}
            ruta={`/fichas/${id}/versiones/${version.numero}`}
            version={version}
            alCambiar={actualizar}
          />
        </div>
        <aside className="grid gap-5">
          <section className="tarjeta grid gap-2 p-4">
            <h2 className="mb-1 flex items-center justify-between font-bold">
              Versión {version.numero} <Etiqueta estado={version.estado} />
            </h2>
            {version.estado !== "publicada" && (
              <button
                className="boton boton-rojo"
                disabled={ocupado}
                onClick={() => cambiar("publicada")}
              >
                {version.estado === "antigua" ? "Volver a esta versión" : "Publicar"}
              </button>
            )}
            {version.estado !== "privada" && version.estado !== "antigua" && (
              <button
                className="boton boton-claro"
                disabled={ocupado}
                onClick={() => cambiar("privada")}
              >
                Dejar privada
              </button>
            )}
            {!ficha.versiones.some((v) => v.estado === "borrador") && (
              <button
                className="boton boton-claro"
                disabled={ocupado}
                onClick={() => accion.mutate({ ruta: "", metodo: "POST" })}
              >
                Crear nueva versión
              </button>
            )}
            <button
              className="boton text-rojo hover:bg-[#fbeced]"
              disabled={ocupado}
              onClick={() => {
                if (confirm(`¿Enviar esta ficha a la papelera? Podrás restaurarla por ${DIAS_PAPELERA} días.`)) {
                  eliminar.mutate();
                }
              }}
            >
              Eliminar ficha
            </button>
          </section>
          <section className="tarjeta p-4">
            <h2 className="mb-2 font-bold">Historial</h2>
            <ul className="grid gap-1">
              {ficha.versiones.map((v) => (
                <li key={v.numero}>
                  <button
                    data-sale={v === version ? undefined : true}
                    aria-current={v === version ? "true" : undefined}
                    onClick={() => {
                      setElegida(v.numero);
                      setGuardada(false);
                      accion.reset();
                    }}
                    className="w-full rounded-lg p-2 text-left text-sm hover:bg-fondo aria-[current]:bg-fondo"
                  >
                    <span className="flex justify-between font-semibold">
                      Versión {v.numero} <Etiqueta estado={v.estado} />
                    </span>
                    <span className="text-xs text-tenue">{fechaHora(v.modificada_en)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
          <section className="tarjeta p-4">
            <h2 className="mb-3 font-bold">Descargar versión {version.numero}</h2>
            <Descargas
              key={version.numero}
              ruta={`/fichas/${id}/versiones/${version.numero}`}
              formatos={["pdf", "imagen", "word", "excel"]}
              token={getToken}
            />
          </section>
          {publicada && <DescargarQR codigo={ficha.codigo} />}
          <p className="px-1 text-xs text-tenue">Código de la ficha: {ficha.codigo}</p>
        </aside>
      </div>
    </div>
  );
}
