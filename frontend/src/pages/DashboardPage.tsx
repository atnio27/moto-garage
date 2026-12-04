import { useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { BottomNav } from "../components/BottomNav";
import { SidebarNav } from "../components/SidebarNav";
import { StatusCard, type IndicatorTone } from "../components/StatusCard";
import { UserAvatar } from "../components/UserAvatar";
import type { NavTab } from "../components/navItems";
import { useAuth } from "../context/AuthContext";
import { fetchHealthStatus } from "../lib/api";

const TAB_PLACEHOLDER: Record<Exclude<NavTab, "inicio">, string> = {
  garaje:
    "Aquí llevarás tus motos al día con kilómetros, horas de uso y ficha técnica en la Fase 1B.",
  alertas:
    "Aquí verás los avisos de cambio de aceite, neumáticos, kit de arrastre e ITV en la Fase 2.",
  asistente:
    "Aquí podrás consultar dudas mecánicas directamente sobre el manual de tu moto en la Fase 3.",
};

export function DashboardPage() {
  const { user, logout } = useAuth();
  const [activeTab, setActiveTab] = useState<NavTab>("inicio");

  const { data, isLoading, isError, isFetching, refetch } = useQuery({
    queryKey: ["health-status"],
    queryFn: fetchHealthStatus,
    retry: 1,
    refetchOnWindowFocus: false,
  });

  if (!user) {
    return null;
  }

  const handleLogout = () => {
    void logout();
  };

  const apiTone: IndicatorTone = isLoading
    ? "neutral"
    : isError
      ? "red"
      : "green";

  const apiBadge = isLoading
    ? "Comprobando"
    : isError
      ? "Sin conexión"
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
      <SidebarNav
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        user={user}
        onLogout={handleLogout}
      />

      <div className="mx-auto max-w-5xl px-4 pt-5 sm:px-6 md:px-8 md:pt-8">
        <div className="mb-4 flex items-center justify-between gap-3 md:hidden">
          <div className="flex min-w-0 items-center gap-2.5">
            <UserAvatar user={user} size="sm" />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-slate-900">
                {user.full_name}
              </p>
              <p className="truncate text-xs text-slate-500">{user.email}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="shrink-0 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-xs"
          >
            Salir
          </button>
        </div>

        <header className="mb-6 rounded-3xl bg-slate-900 p-5 text-white shadow-sm md:p-7">
          <p className="text-xs font-semibold tracking-wider text-sky-400 uppercase">
            Estado del taller
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight md:text-3xl">
            Hola, {user.full_name}
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-300 md:text-base">
            Tu sesión está activa. Aquí tienes el estado actual de conexión de
            la aplicación, la API y la base de datos.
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
                    : "El servidor responde correctamente a las peticiones de la aplicación."
                }
                badgeText={apiBadge}
                tone={apiTone}
              />

              <StatusCard
                title="Base de datos (PostgreSQL)"
                description={
                  data?.database === "connected"
                    ? "La base de datos está activa y lista para guardar motos y mantenimientos."
                    : "Comprueba que Docker Desktop y el contenedor de PostgreSQL están arrancados."
                }
                badgeText={dbBadge}
                tone={dbTone}
              />

              <StatusCard
                title="Búsqueda vectorial (pgvector)"
                description={
                  data?.pgvector === "enabled"
                    ? "La extensión para indexar y consultar manuales PDF está activa."
                    : "Se activará en cuanto PostgreSQL arranque con pgvector."
                }
                badgeText={vectorBadge}
                tone={vectorTone}
              />
            </section>

            <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 text-sm text-slate-600 md:flex-row md:items-center md:justify-between md:p-5">
              <div>
                <p className="font-medium text-slate-800">
                  Diagnóstico actual
                </p>
                <p className="mt-1">
                  {isLoading
                    ? "Consultando el estado actual..."
                    : isError
                      ? "Arranca el servidor backend para verificar la conexión completa."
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
