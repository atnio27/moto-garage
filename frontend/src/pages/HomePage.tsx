import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  Bike,
  CheckCircle2,
  Clock,
  Plus,
} from "lucide-react";

import { SystemStatusPanel } from "../components/SystemStatusPanel";
import { MotorcycleImage } from "../components/garage/MotorcycleImage";
import { OdometerSummary } from "../components/garage/OdometerSummary";
import { PrimaryBadge } from "../components/garage/PrimaryBadge";
import { RenderStatusBadge } from "../components/garage/RenderStatusBadge";
import { AlertStatusBadge } from "../components/maintenance/AlertStatusBadge";
import { useAuth } from "../context/AuthContext";
import { useAlerts } from "../hooks/useMaintenance";
import { useMotorcycles } from "../hooks/useMotorcycles";
import { CATEGORY_LABELS } from "../lib/motorcycleLabels";

export function HomePage() {
  const { user } = useAuth();
  const { data: motorcycles, isLoading, isError } = useMotorcycles();
  const { data: alertsData, isLoading: alertsLoading } = useAlerts();

  if (!user) {
    return null;
  }

  const totalCount = motorcycles?.length ?? 0;
  const featured =
    motorcycles?.find((moto) => moto.is_primary) ?? motorcycles?.[0] ?? null;
  const others =
    motorcycles?.filter((moto) => moto.id !== featured?.id) ?? [];

  const overdueCount = alertsData?.overdue_count ?? 0;
  const upcomingCount = alertsData?.upcoming_count ?? 0;
  const okCount = alertsData?.ok_count ?? 0;
  const urgentAlerts = (alertsData?.items ?? []).slice(0, 4);

  return (
    <div className="space-y-6">
      <header className="rounded-3xl bg-slate-900 p-5 text-white shadow-sm md:p-7">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-semibold tracking-wider text-sky-400 uppercase">
              Resumen del garaje
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight md:text-3xl">
              Hola, {user.full_name}
            </h1>
            <p className="mt-1 text-sm text-slate-300">
              {isLoading
                ? "Cargando tus motos..."
                : totalCount === 0
                  ? "Todavía no has guardado ninguna moto en tu garaje."
                  : totalCount === 1
                    ? "Tienes 1 moto registrada en tu garaje."
                    : `Tienes ${totalCount} motos registradas en tu garaje.`}
            </p>
          </div>

          <Link
            to="/garage/new"
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-2xl bg-sky-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-sky-400"
          >
            <Plus className="h-4 w-4" />
            Añadir moto
          </Link>
        </div>
      </header>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Bell className="h-4 w-4 text-sky-700" />
            <h2 className="text-sm font-bold text-slate-900">
              Estado de mantenimiento
            </h2>
          </div>
          <Link
            to="/alerts"
            className="inline-flex items-center gap-1 text-xs font-semibold text-sky-700 hover:underline"
          >
            Ver todas las alertas
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-3">
          <Link
            to="/alerts"
            className="rounded-xl border border-rose-100 bg-rose-50/50 p-3 transition hover:border-rose-200"
          >
            <div className="flex items-center justify-between text-rose-700">
              <span className="text-xs font-semibold">Vencidas</span>
              <AlertTriangle className="h-3.5 w-3.5" />
            </div>
            <p className="mt-1 text-xl font-bold text-slate-900">
              {alertsLoading ? "—" : overdueCount}
            </p>
          </Link>

          <Link
            to="/alerts"
            className="rounded-xl border border-amber-100 bg-amber-50/50 p-3 transition hover:border-amber-200"
          >
            <div className="flex items-center justify-between text-amber-800">
              <span className="text-xs font-semibold">Próximas</span>
              <Clock className="h-3.5 w-3.5" />
            </div>
            <p className="mt-1 text-xl font-bold text-slate-900">
              {alertsLoading ? "—" : upcomingCount}
            </p>
          </Link>

          <Link
            to="/alerts"
            className="rounded-xl border border-emerald-100 bg-emerald-50/50 p-3 transition hover:border-emerald-200"
          >
            <div className="flex items-center justify-between text-emerald-700">
              <span className="text-xs font-semibold">Al día</span>
              <CheckCircle2 className="h-3.5 w-3.5" />
            </div>
            <p className="mt-1 text-xl font-bold text-slate-900">
              {alertsLoading ? "—" : okCount}
            </p>
          </Link>
        </div>

        {!alertsLoading && urgentAlerts.length > 0 ? (
          <ul className="mt-4 divide-y divide-slate-100 border-t border-slate-100">
            {urgentAlerts.map((item) => (
              <li key={item.schedule_id}>
                <Link
                  to={`/garage/${item.motorcycle.id}?tab=schedules`}
                  className="flex items-center justify-between gap-3 py-3 transition hover:text-sky-700"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <AlertStatusBadge status={item.alert.status} />
                      <span className="text-xs font-semibold text-slate-600">
                        {item.motorcycle.brand} {item.motorcycle.model}
                      </span>
                    </div>
                    <p className="mt-1 truncate text-sm font-semibold text-slate-900">
                      {item.title}
                    </p>
                    <p className="text-xs text-slate-500">
                      {item.alert.urgency_reason}
                    </p>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" />
                </Link>
              </li>
            ))}
          </ul>
        ) : !alertsLoading && (alertsData?.total_schedules ?? 0) > 0 ? (
          <p className="mt-3 border-t border-slate-100 pt-3 text-xs text-slate-500">
            No tienes mantenimientos vencidos ni próximos en este momento.
          </p>
        ) : null}
      </section>

      {isLoading ? (
        <div className="h-56 animate-pulse rounded-2xl border border-slate-200 bg-white" />
      ) : isError ? (
        <div className="rounded-2xl border border-rose-200 bg-white p-5 text-sm text-rose-700">
          No se pudo cargar tu garaje. Comprueba la conexión con el servidor.
        </div>
      ) : featured ? (
        <section className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          <Link
            to={`/garage/${featured.id}`}
            className="group overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs transition hover:border-slate-300 hover:shadow-md lg:col-span-2"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2">
              <div className="relative">
                <MotorcycleImage
                  src={featured.primary_image_url}
                  alt={`${featured.brand} ${featured.model}`}
                  category={featured.category}
                  className="h-full"
                />
                <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
                  {featured.is_primary ? <PrimaryBadge /> : null}
                  <RenderStatusBadge status={featured.render_status} />
                </div>
              </div>

              <div className="flex flex-col justify-between gap-4 p-5">
                <div>
                  <p className="text-xs font-semibold tracking-wide text-sky-700 uppercase">
                    {featured.is_primary ? "Moto principal" : "Tu moto"}
                  </p>
                  <h2 className="mt-1 text-xl font-bold text-slate-900 group-hover:text-sky-700">
                    {featured.brand} {featured.model}
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    {featured.nickname ? `${featured.nickname} · ` : ""}
                    {featured.year} · {featured.displacement_cc} cc ·{" "}
                    {CATEGORY_LABELS[featured.category]}
                  </p>
                </div>

                <div className="space-y-3 border-t border-slate-100 pt-3">
                  <OdometerSummary
                    trackingMode={featured.tracking_mode}
                    currentKm={featured.current_km}
                    currentHours={featured.current_hours}
                    size="md"
                  />
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-700">
                    Abrir ficha y mantenimientos
                    <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </div>
            </div>
          </Link>

          <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div>
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900">
                  Otras motos
                </h2>
                <Link
                  to="/garage"
                  className="text-xs font-semibold text-sky-700 hover:underline"
                >
                  Ver todo
                </Link>
              </div>

              {others.length > 0 ? (
                <ul className="mt-3 divide-y divide-slate-100">
                  {others.slice(0, 4).map((moto) => (
                    <li key={moto.id}>
                      <Link
                        to={`/garage/${moto.id}`}
                        className="flex items-center justify-between gap-3 py-2.5 text-sm transition hover:text-sky-700"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-slate-900">
                            {moto.brand} {moto.model}
                          </p>
                          <p className="text-xs text-slate-500">
                            {moto.year} · {CATEGORY_LABELS[moto.category]}
                          </p>
                        </div>
                        <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" />
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-sm text-slate-500">
                  ¿Tienes otra moto de campo, circuito o ciudad? Añádela para
                  llevar todo centralizado.
                </p>
              )}
            </div>

            <Link
              to="/garage"
              className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              <Bike className="h-4 w-4" />
              Ir al garaje completo
            </Link>
          </div>
        </section>
      ) : (
        <section className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center shadow-xs">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-600">
            <Bike className="h-6 w-6" />
          </div>
          <h2 className="mt-3 text-lg font-bold text-slate-900">
            Tu garaje está vacío
          </h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">
            Guarda tu primera moto con sus kilómetros o horas, presiones,
            reglajes y fotos reales.
          </p>
          <Link
            to="/garage/new"
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800"
          >
            <Plus className="h-4 w-4" />
            Añadir mi primera moto
          </Link>
        </section>
      )}

      <SystemStatusPanel />
    </div>
  );
}
