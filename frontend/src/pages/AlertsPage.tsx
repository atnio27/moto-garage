import { useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  CheckCircle2,
  Clock,
} from "lucide-react";

import {
  AlertStatusBadge,
  getProgressBarColor,
} from "../components/maintenance/AlertStatusBadge";
import { MaintenanceLogModal } from "../components/maintenance/MaintenanceLogModal";
import { useAlerts } from "../hooks/useMaintenance";
import { useMotorcycles } from "../hooks/useMotorcycles";
import { ApiError } from "../lib/api";
import {
  formatDateEs,
  formatIntervalParts,
  MAINTENANCE_CATEGORY_LABELS,
  type AlertItem,
} from "../types/maintenance";

type StatusFilter = "pending" | "overdue" | "upcoming" | "all";

export function AlertsPage() {
  const [selectedMotoId, setSelectedMotoId] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("pending");
  const [activeLogItem, setActiveLogItem] = useState<AlertItem | null>(null);

  const { data: motorcycles } = useMotorcycles();
  const { data, isLoading, isError, error, refetch } = useAlerts({
    motorcycleId: selectedMotoId || undefined,
    includeOk: statusFilter === "all",
  });

  const filteredItems = (data?.items ?? []).filter((item) => {
    if (statusFilter === "overdue") {
      return item.alert.status === "overdue";
    }
    if (statusFilter === "upcoming") {
      return item.alert.status === "upcoming";
    }
    if (statusFilter === "pending") {
      return item.alert.status !== "ok";
    }
    return true;
  });

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold tracking-wider text-sky-700 uppercase">
            Control de mantenimiento
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
            Alertas del garaje
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Revisa qué operaciones están vencidas o próximas en todas tus motos y
            regístralas al momento.
          </p>
        </div>
      </header>

      <section className="grid grid-cols-3 gap-3 sm:gap-4">
        <button
          type="button"
          onClick={() => setStatusFilter("overdue")}
          className={`rounded-2xl border p-4 text-left shadow-xs transition ${
            statusFilter === "overdue"
              ? "border-rose-400 bg-rose-50/70"
              : "border-slate-200 bg-white hover:border-rose-200"
          }`}
        >
          <div className="flex items-center justify-between text-rose-700">
            <span className="text-xs font-semibold">Vencidas</span>
            <AlertTriangle className="h-4 w-4" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {data?.overdue_count ?? 0}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter("upcoming")}
          className={`rounded-2xl border p-4 text-left shadow-xs transition ${
            statusFilter === "upcoming"
              ? "border-amber-400 bg-amber-50/70"
              : "border-slate-200 bg-white hover:border-amber-200"
          }`}
        >
          <div className="flex items-center justify-between text-amber-700">
            <span className="text-xs font-semibold">Próximas</span>
            <Clock className="h-4 w-4" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {data?.upcoming_count ?? 0}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter("all")}
          className={`rounded-2xl border p-4 text-left shadow-xs transition ${
            statusFilter === "all"
              ? "border-emerald-400 bg-emerald-50/70"
              : "border-slate-200 bg-white hover:border-emerald-200"
          }`}
        >
          <div className="flex items-center justify-between text-emerald-700">
            <span className="text-xs font-semibold">Al día</span>
            <CheckCircle2 className="h-4 w-4" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {data?.ok_count ?? 0}
          </p>
        </button>
      </section>

      <section className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              ["pending", "Pendientes"],
              ["overdue", "Solo vencidas"],
              ["upcoming", "Solo próximas"],
              ["all", "Todas"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => setStatusFilter(value)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                statusFilter === value
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="sm:w-64">
          <label htmlFor="alerts-moto-filter" className="sr-only">
            Filtrar por moto
          </label>
          <select
            id="alerts-moto-filter"
            value={selectedMotoId}
            onChange={(event) => setSelectedMotoId(event.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 focus:border-sky-500 focus:outline-none"
          >
            <option value="">Todas las motos</option>
            {(motorcycles ?? []).map((moto) => (
              <option key={moto.id} value={moto.id}>
                {moto.brand} {moto.model}
                {moto.nickname ? ` (${moto.nickname})` : ""}
              </option>
            ))}
          </select>
        </div>
      </section>

      {isLoading ? (
        <div className="space-y-3">
          <div className="h-32 animate-pulse rounded-2xl bg-white" />
          <div className="h-32 animate-pulse rounded-2xl bg-white" />
        </div>
      ) : isError ? (
        <div className="rounded-2xl border border-rose-200 bg-white p-6 text-center shadow-xs">
          <p className="text-sm font-medium text-rose-700">
            {error instanceof ApiError
              ? error.message
              : "No se pudieron cargar las alertas del garaje."}
          </p>
          <button
            type="button"
            onClick={() => void refetch()}
            className="mt-3 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white"
          >
            Reintentar
          </button>
        </div>
      ) : filteredItems.length === 0 ? (
        <section className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center shadow-xs">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
            <Bell className="h-6 w-6" />
          </div>
          <h2 className="mt-3 text-base font-bold text-slate-900">
            {(data?.total_schedules ?? 0) === 0
              ? "Todavía no tienes intervalos configurados"
              : "Sin alertas en este filtro"}
          </h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">
            {(data?.total_schedules ?? 0) === 0
              ? "Entra en cualquiera de tus motos y carga el plan base orientativo en la pestaña Plan e intervalos."
              : "Todo está al día para la selección actual. Puedes cambiar el filtro para ver los intervalos en regla."}
          </p>
          {(data?.total_schedules ?? 0) === 0 ? (
            <Link
              to="/garage"
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white"
            >
              Ir al garaje
              <ArrowRight className="h-4 w-4" />
            </Link>
          ) : null}
        </section>
      ) : (
        <div className="space-y-3">
          {filteredItems.map((item) => {
            const clampedPercent = Math.min(
              100,
              Math.max(0, item.alert.progress_percent),
            );
            const barColor = getProgressBarColor(item.alert.status);

            return (
              <article
                key={item.schedule_id}
                className={`rounded-2xl border bg-white p-5 shadow-xs ${
                  item.alert.status === "overdue"
                    ? "border-rose-200"
                    : item.alert.status === "upcoming"
                      ? "border-amber-200"
                      : "border-slate-200"
                }`}
              >
                <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <AlertStatusBadge status={item.alert.status} />
                      <Link
                        to={`/garage/${item.motorcycle.id}?tab=schedules`}
                        className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-800 transition hover:bg-slate-200"
                      >
                        {item.motorcycle.brand} {item.motorcycle.model}
                      </Link>
                      <span className="text-xs text-slate-500">
                        {MAINTENANCE_CATEGORY_LABELS[item.category]}
                      </span>
                    </div>

                    <div>
                      <h2 className="text-base font-bold text-slate-900">
                        {item.title}
                      </h2>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {formatIntervalParts(item)}
                        {item.last_done_date
                          ? ` · Última vez: ${formatDateEs(item.last_done_date)}`
                          : " · Sin registro previo"}
                      </p>
                    </div>

                    <div className="max-w-lg space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-800">
                          {item.alert.urgency_reason}
                        </span>
                        <span className="text-slate-500">
                          {Math.round(item.alert.progress_percent)} %
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={`h-full rounded-full ${barColor}`}
                          style={{ width: `${clampedPercent}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2 md:flex-col md:items-stretch">
                    <button
                      type="button"
                      onClick={() => setActiveLogItem(item)}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-slate-800 md:flex-none"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      Registrar hecho
                    </button>
                    <Link
                      to={`/garage/${item.motorcycle.id}?tab=schedules`}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 md:flex-none"
                    >
                      Ver moto
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {activeLogItem ? (
        <MaintenanceLogModal
          open={Boolean(activeLogItem)}
          motorcycleId={activeLogItem.motorcycle.id}
          motorcycleName={`${activeLogItem.motorcycle.brand} ${activeLogItem.motorcycle.model}`}
          trackingMode={activeLogItem.motorcycle.tracking_mode}
          currentKm={activeLogItem.motorcycle.current_km}
          currentHours={activeLogItem.motorcycle.current_hours}
          initialScheduleId={activeLogItem.schedule_id}
          prefill={{
            scheduleId: activeLogItem.schedule_id,
            category: activeLogItem.category,
            title: activeLogItem.title,
            odometerKm:
              activeLogItem.motorcycle.tracking_mode === "km" ||
              activeLogItem.motorcycle.tracking_mode === "both"
                ? activeLogItem.motorcycle.current_km
                : null,
            engineHours:
              activeLogItem.motorcycle.tracking_mode === "hours" ||
              activeLogItem.motorcycle.tracking_mode === "both"
                ? activeLogItem.motorcycle.current_hours
                : null,
          }}
          onClose={() => setActiveLogItem(null)}
        />
      ) : null}
    </div>
  );
}
