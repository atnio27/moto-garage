import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Gauge, Pencil, Trash2 } from "lucide-react";

import { ConfirmDialog } from "../components/garage/ConfirmDialog";
import { OdometerSummary } from "../components/garage/OdometerSummary";
import { PrimaryBadge } from "../components/garage/PrimaryBadge";
import { ReferencePhotoStrip } from "../components/garage/ReferencePhotoStrip";
import { RenderStatusBadge } from "../components/garage/RenderStatusBadge";
import { SetupNotesCard } from "../components/garage/SetupNotesCard";
import { SpecsCard } from "../components/garage/SpecsCard";
import { StudioRenderPanel } from "../components/garage/StudioRenderPanel";
import { UpdateOdometerModal } from "../components/garage/UpdateOdometerModal";
import {
  useDeleteMotorcycle,
  useMotorcycle,
} from "../hooks/useMotorcycles";
import { ApiError } from "../lib/api";
import {
  CATEGORY_LABELS,
  TRACKING_MODE_LABELS,
} from "../lib/motorcycleLabels";

export function MotorcycleDetailPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();

  const { data: motorcycle, isLoading, isError, error } = useMotorcycle(id);
  const deleteMutation = useDeleteMotorcycle();

  const [odometerOpen, setOdometerOpen] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const handleConfirmDelete = async () => {
    if (!motorcycle) {
      return;
    }
    try {
      await deleteMutation.mutateAsync(motorcycle.id);
      navigate("/garage", { replace: true });
    } catch {
      // El error se muestra en el diálogo.
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-6 w-32 animate-pulse rounded-lg bg-slate-200" />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="h-80 animate-pulse rounded-2xl bg-white" />
          <div className="h-80 animate-pulse rounded-2xl bg-white" />
        </div>
      </div>
    );
  }

  if (isError || !motorcycle) {
    const message =
      error instanceof ApiError
        ? error.message
        : "No se pudo cargar la ficha de esta moto.";

    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-xs">
        <p className="text-sm font-medium text-rose-700">{message}</p>
        <Link
          to="/garage"
          className="mt-4 inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          Volver al garaje
        </Link>
      </div>
    );
  }

  const deleteError =
    deleteMutation.error instanceof ApiError
      ? deleteMutation.error.message
      : deleteMutation.error
        ? "No se pudo eliminar la moto."
        : null;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <Link
          to="/garage"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 transition hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Volver al garaje
        </Link>

        <div className="flex items-center gap-2">
          <Link
            to={`/garage/${motorcycle.id}/edit`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50"
          >
            <Pencil className="h-3.5 w-3.5" />
            Editar ficha
          </Link>
          <button
            type="button"
            onClick={() => setConfirmDeleteOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3.5 py-2 text-xs font-semibold text-rose-700 shadow-xs transition hover:bg-rose-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Eliminar moto
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 lg:items-start">
        <div className="space-y-5">
          <StudioRenderPanel motorcycle={motorcycle} />
          <ReferencePhotoStrip motorcycle={motorcycle} />
        </div>

        <div className="space-y-5">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex flex-wrap items-center gap-2">
              {motorcycle.is_primary ? <PrimaryBadge /> : null}
              <RenderStatusBadge status={motorcycle.render_job?.status} />
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                {CATEGORY_LABELS[motorcycle.category]}
              </span>
            </div>

            <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900">
              {motorcycle.brand} {motorcycle.model}
            </h1>

            {motorcycle.nickname ? (
              <p className="mt-0.5 text-sm font-medium text-sky-700">
                {motorcycle.nickname}
              </p>
            ) : null}

            <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 text-xs sm:grid-cols-3">
              <div>
                <dt className="text-slate-500">Año</dt>
                <dd className="mt-0.5 font-semibold text-slate-900">
                  {motorcycle.year}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Cilindrada</dt>
                <dd className="mt-0.5 font-semibold text-slate-900">
                  {motorcycle.displacement_cc} cc
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Matrícula</dt>
                <dd className="mt-0.5 font-semibold text-slate-900">
                  {motorcycle.license_plate || "Sin matrícula"}
                </dd>
              </div>
              <div className="col-span-2 sm:col-span-3">
                <dt className="text-slate-500">Acabado / colores</dt>
                <dd className="mt-0.5 font-medium text-slate-800">
                  {motorcycle.color_scheme || "Sin especificar"}
                </dd>
              </div>
            </dl>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-xs font-medium text-slate-500">
                  Contador ({TRACKING_MODE_LABELS[motorcycle.tracking_mode]})
                </p>
                <div className="mt-1.5">
                  <OdometerSummary
                    trackingMode={motorcycle.tracking_mode}
                    currentKm={motorcycle.current_km}
                    currentHours={motorcycle.current_hours}
                    size="md"
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={() => setOdometerOpen(true)}
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-slate-800"
              >
                <Gauge className="h-4 w-4" />
                Actualizar km / horas
              </button>
            </div>
          </section>

          <SpecsCard motorcycle={motorcycle} />
          <SetupNotesCard motorcycle={motorcycle} />
        </div>
      </div>

      <UpdateOdometerModal
        open={odometerOpen}
        motorcycle={motorcycle}
        onClose={() => setOdometerOpen(false)}
      />

      <ConfirmDialog
        open={confirmDeleteOpen}
        title="Eliminar moto"
        message={`¿Seguro que quieres eliminar la ${motorcycle.brand} ${motorcycle.model}? Se borrarán también sus fotos y renders asociados.`}
        confirmLabel="Eliminar definitivamente"
        isLoading={deleteMutation.isPending}
        errorMessage={deleteError}
        onConfirm={() => void handleConfirmDelete()}
        onClose={() => setConfirmDeleteOpen(false)}
      />
    </div>
  );
}
