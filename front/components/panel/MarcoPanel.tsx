"use client";

import { UserButton, useAuth } from "@clerk/nextjs";
import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import {
  Activity,
  BarChart3,
  BookOpen,
  ChevronsLeft,
  Images,
  Route,
  ScrollText,
  Users,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { ErrorApi } from "@/lib/api";
import type { Cuenta, Rol } from "@/lib/tipos";
import { Marca } from "../Marca";
import { Cargando, Mensaje } from "./piezas";
import { CuentaContext, useApi } from "./sesion";

/** El super admin ve lo técnico; los admins, las fichas y sus estadísticas. La API lo exige. */
const SECCIONES: { ruta: string; nombre: string; icono: typeof Users; roles: Rol[] }[] = [
  { ruta: "/panel/fichas", nombre: "Fichas", icono: BookOpen, roles: ["admin"] },
  { ruta: "/panel/recorridos", nombre: "Recorridos", icono: Route, roles: ["admin"] },
  { ruta: "/panel/estadisticas", nombre: "Estadísticas", icono: BarChart3, roles: ["admin"] },
  { ruta: "/panel/sistema", nombre: "Sistema", icono: Activity, roles: ["super_admin"] },
  { ruta: "/panel/usuarios", nombre: "Usuarios", icono: Users, roles: ["super_admin"] },
  { ruta: "/panel/galeria", nombre: "Galería", icono: Images, roles: ["super_admin"] },
  {
    ruta: "/panel/auditoria",
    nombre: "Auditoría",
    icono: ScrollText,
    roles: ["admin", "super_admin"],
  },
];

export function MarcoPanel({ children }: { children: React.ReactNode }) {
  const [cliente] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            // Un rechazo de la API no cambia por repetirlo; un fallo de red, sí
            retry: (n, e) => n < 2 && !(e instanceof ErrorApi && e.estado >= 400 && e.estado < 500),
          },
        },
      }),
  );
  return (
    <QueryClientProvider client={cliente}>
      <PorSesion>{children}</PorSesion>
    </QueryClientProvider>
  );
}

/** Al cambiar de cuenta se monta de nuevo, sin datos de la anterior. */
function PorSesion({ children }: { children: React.ReactNode }) {
  const { userId } = useAuth();
  const [lento, setLento] = useState(false);
  useEffect(() => {
    if (userId) return;
    const reloj = setTimeout(() => setLento(true), 10_000);
    return () => clearTimeout(reloj);
  }, [userId]);
  if (!userId) {
    if (!lento) return <Cargando />;
    return (
      <main className="grid min-h-dvh place-content-center gap-4 p-6 text-center">
        <p>El inicio de sesión no responde. Revisa tu conexión.</p>
        <button className="boton boton-rojo" onClick={() => location.reload()}>
          Recargar
        </button>
      </main>
    );
  }
  return (
    <Contenido key={userId} userId={userId}>
      {children}
    </Contenido>
  );
}

const CLAVE_MENU = "menu-panel";

function leerMenu(): boolean {
  try {
    return localStorage.getItem(CLAVE_MENU) !== "false";
  } catch {
    return true;
  }
}

function Contenido({ children, userId }: { children: React.ReactNode; userId: string }) {
  const ruta = usePathname();
  const llamar = useApi();
  // Solo se dibuja en el navegador, así que se puede leer lo guardado desde el primer momento
  const [abierto, setAbierto] = useState(leerMenu);
  const alternar = () => {
    setAbierto(!abierto);
    try {
      localStorage.setItem(CLAVE_MENU, String(!abierto));
    } catch {
      // Sin almacenamiento, no se recuerda
    }
  };
  const { data: cuenta, error } = useQuery({
    queryKey: ["cuenta", userId],
    queryFn: () => llamar<Cuenta>("/cuenta/registro", "POST"),
  });

  if (error) return <Aviso titulo="No pudimos abrir tu cuenta" texto={error.message} />;
  if (!cuenta) return <Cargando />;
  if (!cuenta.activo) {
    return (
      <Aviso
        titulo="Tu cuenta está desactivada"
        texto="Escríbele al super administrador del museo si necesitas volver a entrar."
      />
    );
  }
  if (!cuenta.rol) {
    return (
      <Aviso
        titulo="Tu cuenta está pendiente de activación"
        texto="El super administrador debe asignarte un rol antes de que puedas entrar."
      />
    );
  }

  const rol = cuenta.rol;
  const secciones = SECCIONES.filter((s) => s.roles.includes(rol));
  const seccion = SECCIONES.find((s) => ruta.startsWith(s.ruta));
  return (
    <CuentaContext value={cuenta}>
      <div className="menu-panel min-h-dvh lg:grid print:block" data-abierto={abierto}>
        <aside className="print:hidden flex flex-col border-b border-borde bg-white lg:sticky lg:top-0 lg:h-dvh lg:overflow-y-auto lg:overflow-x-hidden lg:border-b-0 lg:border-r">
          <div className="flex items-center justify-between border-t-4 border-rojo p-4">
            <Marca destino="/panel" />
            <span className="lg:hidden">
              <UserButton />
            </span>
          </div>
          <nav aria-label="Panel" className="flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-col">
            {secciones.map(({ ruta: destino, nombre, icono: Icono }) => (
              <Link
                key={destino}
                href={destino}
                aria-current={ruta.startsWith(destino) ? "page" : undefined}
                title={abierto ? undefined : nombre}
                className="menu-item flex min-h-11 shrink-0 whitespace-nowrap items-center gap-3 rounded-lg px-3 text-sm font-medium hover:bg-fondo aria-[current]:bg-azul aria-[current]:text-white"
              >
                <Icono size={18} className="shrink-0" aria-hidden />
                <span className="menu-texto">{nombre}</span>
              </Link>
            ))}
          </nav>
          <button
            onClick={alternar}
            aria-expanded={abierto}
            title={abierto ? undefined : "Abrir menú"}
            className="menu-item mx-3 mb-2 mt-auto hidden min-h-11 shrink-0 items-center gap-3 whitespace-nowrap rounded-lg px-3 text-sm font-medium text-tenue hover:bg-fondo lg:flex"
          >
            <ChevronsLeft size={18} className="menu-flecha shrink-0" aria-hidden />
            <span className="menu-texto">{abierto ? "Contraer menú" : "Abrir menú"}</span>
          </button>
          <div className="hidden shrink-0 items-center gap-3 border-t border-borde p-4 lg:flex">
            <UserButton />
            <span className="menu-texto w-44 shrink-0 text-sm leading-tight">
              <span className="block truncate font-semibold">{cuenta.nombre}</span>
              <span className="text-xs text-tenue">
                {rol === "admin" ? "Administrador" : "Super administrador"}
              </span>
            </span>
          </div>
        </aside>
        <main className="min-w-0 p-4 sm:p-8 print:p-0">
          {seccion && !seccion.roles.includes(rol) ? (
            <Mensaje>No tienes permiso para esta sección.</Mensaje>
          ) : (
            children
          )}
        </main>
      </div>
    </CuentaContext>
  );
}

function Aviso({ titulo, texto }: { titulo: string; texto: string }) {
  return (
    <main className="mx-auto grid min-h-dvh max-w-lg content-center gap-4 p-6">
      <div className="flex items-center justify-between">
        <Marca />
        <UserButton />
      </div>
      <h1 className="text-2xl font-bold text-azul">{titulo}</h1>
      <p>{texto}</p>
    </main>
  );
}
