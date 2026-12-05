import { useQuery } from "@tanstack/react-query";
import { ChevronDown } from "lucide-react";

import { fetchHealthStatus } from "../lib/api";
import { StatusCard, type IndicatorTone } from "./StatusCard";

export function SystemStatusPanel() {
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
    <details className="group rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-semibold text-slate-700 select-none">
        <span>Estado del sistema</span>
        <span className="inline-flex items-center gap-2 text-xs font-medium text-slate-500">
          {isLoading ? "Comprobando..." : isError ? "Con incidencias" : "Todo conectado"}
          <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" />
        </span>
      </summary>

      <div className="mt-4 space-y-4">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          <StatusCard
            title="API Backend (FastAPI)"
            description={
              isError
                ? "No se pudo contactar con el servidor local."
                : "El servidor responde correctamente a las peticiones."
            }
            badgeText={apiBadge}
            tone={apiTone}
          />

          <StatusCard
            title="Base de datos (PostgreSQL)"
            description={
              data?.database === "connected"
                ? "La base de datos está activa y lista para guardar tus motos."
                : "Comprueba que Docker y PostgreSQL están arrancados."
            }
            badgeText={dbBadge}
            tone={dbTone}
          />

          <StatusCard
            title="Búsqueda vectorial (pgvector)"
            description={
              data?.pgvector === "enabled"
                ? "La extensión para indexar manuales PDF está activa."
                : "Se activará en cuanto PostgreSQL arranque con pgvector."
            }
            badgeText={vectorBadge}
            tone={vectorTone}
          />
        </div>

        <div className="flex flex-col gap-3 rounded-xl bg-slate-50 p-3.5 text-sm text-slate-600 md:flex-row md:items-center md:justify-between">
          <p>
            {isLoading
              ? "Consultando el estado actual..."
              : isError
                ? "Arranca el servidor backend para verificar la conexión completa."
                : data?.detail}
          </p>
          <button
            type="button"
            onClick={() => void refetch()}
            disabled={isFetching}
            className="shrink-0 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60"
          >
            {isFetching ? "Comprobando..." : "Comprobar de nuevo"}
          </button>
        </div>
      </div>
    </details>
  );
}
