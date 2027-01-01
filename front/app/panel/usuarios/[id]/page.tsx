"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Cargando, Falla, Mensaje, Titulo } from "@/components/panel/piezas";
import { useApi } from "@/components/panel/sesion";
import { fechaHora } from "@/lib/fechas";
import type { Cuenta, SesionUsuario } from "@/lib/tipos";

export default function Sesiones() {
  const { id } = useParams<{ id: string }>();
  const llamar = useApi();
  const usuarios = useQuery({
    queryKey: ["usuarios"],
    queryFn: () => llamar<Cuenta[]>("/usuarios"),
  });
  const { data, error } = useQuery({
    queryKey: ["sesiones", id],
    queryFn: () => llamar<SesionUsuario[]>(`/usuarios/${id}/sesiones`),
  });
  const nombre = usuarios.data?.find((u) => u.id === id)?.nombre;
  return (
    <>
      <Link
        href="/panel/usuarios"
        className="con-icono inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-azul hover:underline"
      >
        <ArrowLeft size={16} aria-hidden /> Usuarios
      </Link>
      <Titulo>{nombre ? `Sesiones de ${nombre}` : "Sesiones"}</Titulo>
      <p className="-mt-4 mb-5 text-sm text-tenue">
        Son los ingresos que Clerk conserva. Los más antiguos pueden no aparecer.
      </p>
      <Falla error={error} />
      {!data ? (
        !error && <Cargando />
      ) : data.length === 0 ? (
        <Mensaje>No hay ingresos registrados.</Mensaje>
      ) : (
        <ul className="tarjeta divide-y divide-borde">
          {data.map((s) => (
            <li key={s.id} className="flex flex-wrap items-center gap-x-6 gap-y-1 p-4 text-sm">
              <span className="min-w-52 flex-1">
                <b className="block">{s.dispositivo || "Dispositivo desconocido"}</b>
                <span className="text-tenue">{s.lugar || "Lugar desconocido"}</span>
              </span>
              <span>
                <span className="block">Entró el {fechaHora(s.inicio)}</span>
                <span className="text-tenue">Última actividad: {fechaHora(s.ultima_actividad)}</span>
              </span>
              <span
                className={`w-20 rounded-full py-1 text-center text-xs font-semibold ${s.activa ? "bg-biologia text-white" : "bg-gris"}`}
              >
                {s.activa ? "Activa" : "Cerrada"}
              </span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
