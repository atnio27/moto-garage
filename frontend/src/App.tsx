import { useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { BottomNav } from "./components/BottomNav";
import { SidebarNav } from "./components/SidebarNav";
import { StatusCard, type IndicatorTone } from "./components/StatusCard";
import type { NavTab } from "./components/navItems";
import { fetchHealthStatus } from "./lib/api";

const TAB_PLACEHOLDER: Record<Exclude<NavTab, "inicio">, string> = {
  garaje:
    "Aqui llevaras tus motos al dia con kilometros, horas de uso y ficha tecnica.",
  alertas:
    "Aqui veras los avisos de cambio de aceite, neumaticos, kit de arrastre e ITV.",
  asistente:
    "Aqui podras consultar dudas mecanicas directamente sobre el manual de tu moto.",
};

export function App() {
  const [activeTab, setActiveTab] = useState<NavTab>("inicio");

  const { data, isLoading, isError, isFetching, refetch } = useQuery({
    queryKey: ["health-status"],
    queryFn: fetchHealthStatus,
    retry: 1,
    refetchOnWindowFocus: false,
  });

  const apiTone: IndicatorTone = isLoading
    ? "neutral"
    : isError
      ? "red"
      : "green";

  const apiBadge = isLoading
    ? "Comprobando"
    : isError
      ? "Sin conexion"
      : "Operativo";

  const dbTone: IndicatorTone = isLoading
    ? "neutral"
    : isError
      ? "red"
      : data?.database === "connected"
        ? "green"
        : "red";

  const dbBadge = isLoading
    ? "Comprobando"
    : isError
      ? "No accesible"
      : data?.database === "connected"
        ? "Conectada"
        : "Desconectada";

  const vectorTone: IndicatorTone = isLoading
    ? "neutral"
    : isError
      ? "red"
      : data?.pgvector === "enabled"
        ? "green"
        : data?.pgvector === "available_not_enabled"
          ? "amber"
          : "red";

  const vectorBadge = isLoading
    ? "Comprobando"
    : isError
      ? "Sin datos"
      : data?.pgvector === "enabled"
        ? `Activa (${data.pgvector_version ?? "ok"})`
        : data?.pgvector === "available_not_enabled"
          ? "Sin activar"
          : "No disponible";

  return (
    <div className="min-h-dvh bg-slate-50 pb-24 text-slate-900 md:pb-10 md:pl-64">
      <SidebarNav activeTab={activeTab} onSelectTab={setActiveTab} />

      <div className="mx-auto max-w-5xl px-4 pt-6 sm:px-6 md:px-8 md:pt-8">
        <header className="mb-6 rounded-3xl bg-slate-900 p-5 text-white shadow-sm md:p-7">
          <p className="text-xs font-semibold tracking-wider text-sky-400 uppercase">
            Estado del taller
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight md:text-3xl">
            Moto Garage
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-300 md:text-base">
            Comprobacion de conexion entre la aplicacion, la API y la base de
            datos del garaje.
          </p>
        </header>

        {activeTab === "inicio" ? (
          <main className="space-y-5">
            <section className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              <StatusCard
                title="API Backend (FastAPI)"
                description={
                  isError
                    ? "No se pudo contactar con el servidor local en http://localhost:8000."
                    : "El servidor responde correctamente a las peticiones de la aplicacion."
                }
                badgeText={apiBadge}
                tone={apiTone}
              />

              <StatusCard
                title="Base de datos (PostgreSQL)"
                description={
                  data?.database === "connected"
                    ? "La base de datos esta activa y lista para guardar motos y mantenimientos."
                    : "Comprueba que Docker Desktop y el contenedor de PostgreSQL estan arrancados."
                }
                badgeText={dbBadge}
                tone={dbTone}
              />

              <StatusCard
                title="Busqueda vectorial (pgvector)"
                description={
                  data?.pgvector === "enabled"
                    ? "La extension para indexar y consultar manuales PDF esta activa."
                    : "Se activara en cuanto PostgreSQL arranque con pgvector."
                }
                badgeText={vectorBadge}
                tone={vectorTone}
              />
            </section>

            <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 text-sm text-slate-600 md:flex-row md:items-center md:justify-between md:p-5">
              <div>
                <p className="font-medium text-slate-800">
                  Diagnostico actual
                </p>
                <p className="mt-1">
                  {isLoading
                    ? "Consultando el estado actual..."
                    : isError
                      ? "Arranca el servidor backend para verificar la conexion completa."
                      : data?.detail}
                </p>
              </div>

              <button
                type="button"
                onClick={() => void refetch()}
                disabled={isFetching}
                className="w-full shrink-0 rounded-2xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white shadow-xs transition active:scale-[0.99] disabled:opacity-60 md:w-auto"
              >
                {isFetching ? "Comprobando..." : "Comprobar de nuevo"}
              </button>
            </div>
          </main>
        ) : (
          <main className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs md:p-6">
            <h2 className="text-lg font-semibold capitalize text-slate-900">
              {activeTab}
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              {TAB_PLACEHOLDER[activeTab]}
            </p>
          </main>
        )}
      </div>

      <BottomNav activeTab={activeTab} onSelectTab={setActiveTab} />
    </div>
  );
}

export default App;
