"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { Cargando, Falla, Titulo } from "@/components/panel/piezas";
import { useApi, useCuenta } from "@/components/panel/sesion";
import { fecha } from "@/lib/fechas";
import type { Cuenta, Rol } from "@/lib/tipos";

type Cambio = { id: string; rol?: Rol | null; activo?: boolean };

export default function Usuarios() {
  const llamar = useApi();
  const yo = useCuenta();
  const cache = useQueryClient();
  const { data, error } = useQuery({
    queryKey: ["usuarios"],
    queryFn: () => llamar<Cuenta[]>("/usuarios"),
  });
  const cambiar = useMutation({
    mutationFn: ({ id, ...cambio }: Cambio) => llamar<Cuenta>(`/usuarios/${id}`, "PATCH", cambio),
    onSuccess: () => {
      cache.invalidateQueries({ queryKey: ["usuarios"] });
      cache.invalidateQueries({ queryKey: ["auditoria"] });
    },
  });
  return (
    <>
      <Titulo>Usuarios</Titulo>
      <p className="-mt-4 mb-5 text-sm text-tenue">
        Quien se registra queda sin acceso hasta que le asignes un rol.
      </p>
      <Falla error={error ?? cambiar.error} />
      {!data ? (
        !error && <Cargando />
      ) : (
        <ul className="tarjeta divide-y divide-borde">
          {data.map((u) => (
            <li key={u.id} className="flex flex-wrap items-center gap-3 p-4">
              <span className="min-w-52 flex-1">
                <b>{u.nombre}</b>
                {!u.activo && <span className="ml-2 text-sm text-rojo">Desactivado</span>}
                <span className="block text-sm text-tenue">
                  {u.correo}, desde el {fecha(u.creado_en)}
                </span>
              </span>
              <Link href={`/panel/usuarios/${u.id}`} className="boton boton-claro">
                Ver sesiones
              </Link>
              {u.id === yo.id ? (
                <span className="text-sm text-tenue">Tu cuenta</span>
              ) : (
                <>
                  <select
                    aria-label={`Rol de ${u.nombre}`}
                    className="campo w-56"
                    value={u.rol ?? ""}
                    disabled={cambiar.isPending}
                    onChange={(e) => {
                      const rol = (e.target.value || null) as Rol | null;
                      const elegido = e.target.selectedOptions[0].text;
                      if (confirm(`¿Cambiar el rol de ${u.nombre} a «${elegido}»?`)) {
                        cambiar.mutate({ id: u.id, rol });
                      }
                    }}
                  >
                    <option value="">Sin rol</option>
                    <option value="admin">Administrador</option>
                    <option value="super_admin">Super administrador</option>
                  </select>
                  <button
                    className="boton boton-claro w-28"
                    disabled={cambiar.isPending}
                    onClick={() => cambiar.mutate({ id: u.id, activo: !u.activo })}
                  >
                    {u.activo ? "Desactivar" : "Activar"}
                  </button>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
