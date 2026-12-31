"use client";

export default function Error({ reset }: { reset: () => void }) {
  return (
    <main className="grid min-h-dvh place-items-center p-6 text-center">
      <div>
        <h1 className="text-2xl font-bold text-azul">No pudimos cargar esta página</h1>
        <p className="mt-2 text-tenue">Puede ser un problema de conexión. Intenta de nuevo.</p>
        <button onClick={reset} className="boton boton-rojo mt-6">
          Reintentar
        </button>
      </div>
    </main>
  );
}
