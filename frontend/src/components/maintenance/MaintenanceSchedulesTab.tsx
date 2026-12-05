import { useState } from "react";
import {
  CheckCircle2,
  ClipboardList,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";

import {
  useApplySchedulePresets,
  useDeleteSchedule,
} from "../../hooks/useMaintenance";
import { ApiError } from "../../lib/api";
import {
  formatDateEs,
  formatIntervalParts,
  MAINTENANCE_CATEGORY_LABELS,
  type MaintenanceSchedule,
} from "../../types/maintenance";
import type { MotorcycleDetail } from "../../types/motorcycle";
import { ConfirmDialog } from "../garage/ConfirmDialog";
import { AlertStatusBadge, getProgressBarColor } from "./AlertStatusBadge";
import {
  MaintenanceLogModal,
  type MaintenanceLogPrefill,
} from "./MaintenanceLogModal";
import { ScheduleFormModal } from "./ScheduleFormModal";

interface MaintenanceSchedulesTabProps {
  motorcycle: MotorcycleDetail;
  schedules: MaintenanceSchedule[];
  isLoading: boolean;
  isError: boolean;
  error: unknown;
  onRetry: () => void;
}

export function MaintenanceSchedulesTab({
  motorcycle,
  schedules,
  isLoading,
  isError,
  error,
  onRetry,
}: MaintenanceSchedulesTabProps) {
  const applyPresetsMutation = useApplySchedulePresets(motorcycle.id);
  const deleteScheduleMutation = useDeleteSchedule(motorcycle.id);

  const [scheduleModalOpen, setScheduleModalOpen] = useState(false);
  const [editingSchedule, setEditingSchedule] =
    useState<MaintenanceSchedule | null>(null);
  const [deletingSchedule, setDeletingSchedule] =
    useState<MaintenanceSchedule | null>(null);
  const [quickLogPrefill, setQuickLogPrefill] =
    useState<MaintenanceLogPrefill | null>(null);
  const [presetFeedback, setPresetFeedback] = useState<string | null>(null);

  const handleApplyPresets = async () => {
    setPresetFeedback(null);
    try {
      const result = await applyPresetsMutation.mutateAsync();
      if (result.created.length === 0) {
        setPresetFeedback(
          "Ya tienes activas todas las categorías del plan base orientativo para esta moto.",
        );
      } else {
        setPresetFeedback(
          `Se han añadido ${result.created.length} intervalos orientativos. Puedes editarlos o eliminarlos según tu modelo.`,
        );
      }
    } catch (err) {
      setPresetFeedback(
        err instanceof ApiError
          ? err.message
          : "No se pudo cargar el plan base orientativo.",
      );
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingSchedule) {
      return;
    }
    try {
      await deleteScheduleMutation.mutateAsync(deletingSchedule.id);
      setDeletingSchedule(null);
    } catch {
      // El error se muestra en el diálogo.
    }
  };

  const handleQuickDone = (schedule: MaintenanceSchedule) => {
    setQuickLogPrefill({
      scheduleId: schedule.id,
      category: schedule.category,
      title: schedule.title,
      odometerKm:
        motorcycle.tracking_mode === "km" || motorcycle.tracking_mode === "both"
          ? motorcycle.current_km
          : null,
      engineHours:
        motorcycle.tracking_mode === "hours" ||
        motorcycle.tracking_mode === "both"
          ? motorcycle.current_hours
          : null,
    });
  };

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="h-44 animate-pulse rounded-2xl bg-white" />
        <div className="h-44 animate-pulse rounded-2xl bg-white" />
      </div>
    );
  }

  if (isError) {
    const message =
      error instanceof ApiError
        ? error.message
        : "No se pudo cargar el plan de mantenimiento.";
    return (
      <div className="rounded-2xl border border-rose-200 bg-white p-6 text-center shadow-xs">
        <p className="text-sm font-medium text-rose-700">{message}</p>
        <button
          type="button"
          onClick={onRetry}
          className="mt-3 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white"
        >
          Reintentar
        </button>
      </div>
    );
  }

  const deleteError =
    deleteScheduleMutation.error instanceof ApiError
      ? deleteScheduleMutation.error.message
      : deleteScheduleMutation.error
        ? "No se pudo eliminar el intervalo."
        : null;

  return (
    <div className="space-y-5">
      <section className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-sm font-bold text-slate-900">
            Plan e intervalos de mantenimiento
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Los avisos se recalculan automáticamente según tus kilómetros, horas
            y fechas registradas. El plan base es orientativo y puedes editar o
            eliminar cualquier intervalo según tu modelo exacto de moto.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={applyPresetsMutation.isPending}
            onClick={() => void handleApplyPresets()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
          >
            <Sparkles className="h-3.5 w-3.5 text-sky-600" />
            {applyPresetsMutation.isPending
              ? "Cargando..."
              : "Cargar plan base orientativo"}
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingSchedule(null);
              setScheduleModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-slate-800"
          >
            <Plus className="h-3.5 w-3.5" />
            Nuevo intervalo
          </button>
        </div>
      </section>

      {presetFeedback ? (
        <p className="rounded-xl border border-sky-200 bg-sky-50 px-4 py-2.5 text-xs font-medium text-sky-800">
          {presetFeedback}
        </p>
      ) : null}

      {schedules.length === 0 ? (
        <section className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center shadow-xs">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-600">
            <ClipboardList className="h-6 w-6" />
          </div>
          <h3 className="mt-3 text-base font-bold text-slate-900">
            Aún no hay intervalos configurados
          </h3>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">
            Carga en un clic un plan base orientativo adaptado al tipo de moto o
            añade tus propios intervalos. Podrás editar o eliminar cualquiera
            según tu modelo exacto.
          </p>
          <div className="mt-5 flex flex-col justify-center gap-2 sm:flex-row">
            <button
              type="button"
              disabled={applyPresetsMutation.isPending}
              onClick={() => void handleApplyPresets()}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-sky-600 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-sky-700 disabled:opacity-60"
            >
              <Sparkles className="h-4 w-4" />
              Cargar plan base orientativo
            </button>
            <button
              type="button"
              onClick={() => {
                setEditingSchedule(null);
                setScheduleModalOpen(true);
              }}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              <Plus className="h-4 w-4" />
              Crear intervalo manual
            </button>
          </div>
        </section>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {schedules.map((schedule) => {
            const clampedPercent = Math.min(
              100,
              Math.max(0, schedule.alert.progress_percent),
            );
            const barColor = schedule.is_active
              ? getProgressBarColor(schedule.alert.status)
              : "bg-slate-300";

            return (
              <article
                key={schedule.id}
                className={`flex flex-col justify-between rounded-2xl border bg-white p-5 shadow-xs ${
                  !schedule.is_active
                    ? "border-slate-200 opacity-70"
                    : schedule.alert.status === "overdue"
                      ? "border-rose-200"
                      : schedule.alert.status === "upcoming"
                        ? "border-amber-200"
                        : "border-slate-200"
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {schedule.is_active ? (
                        <AlertStatusBadge status={schedule.alert.status} />
                      ) : (
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600">
                          Pausado
                        </span>
                      )}
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                        {MAINTENANCE_CATEGORY_LABELS[schedule.category]}
                      </span>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingSchedule(schedule);
                          setScheduleModalOpen(true);
                        }}
                        aria-label={`Editar ${schedule.title}`}
                        className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingSchedule(schedule)}
                        aria-label={`Eliminar ${schedule.title}`}
                        className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-700"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <div>
                    <h3 className="text-base font-bold text-slate-900">
                      {schedule.title}
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {formatIntervalParts(schedule)}
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-slate-800">
                        {schedule.alert.urgency_reason}
                      </span>
                      <span className="font-medium text-slate-500">
                        {Math.round(schedule.alert.progress_percent)} %
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={`h-full rounded-full transition-all ${barColor}`}
                        style={{ width: `${clampedPercent}%` }}
                      />
                    </div>
                  </div>

                  <dl className="grid grid-cols-2 gap-2 border-t border-slate-100 pt-3 text-xs">
                    <div>
                      <dt className="text-slate-500">Última vez</dt>
                      <dd className="mt-0.5 font-medium text-slate-800">
                        {schedule.last_done_date
                          ? formatDateEs(schedule.last_done_date)
                          : "Sin registro"}
                        {schedule.last_done_km !== null
                          ? ` · ${schedule.last_done_km.toLocaleString("es-ES")} km`
                          : ""}
                        {schedule.last_done_hours !== null
                          ? ` · ${schedule.last_done_hours} h`
                          : ""}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Próximo hito</dt>
                      <dd className="mt-0.5 font-medium text-slate-800">
                        {[
                          schedule.alert.next_due_km !== null
                            ? `${schedule.alert.next_due_km.toLocaleString("es-ES")} km`
                            : null,
                          schedule.alert.next_due_hours !== null
                            ? `${schedule.alert.next_due_hours} h`
                            : null,
                          schedule.alert.next_due_date
                            ? formatDateEs(schedule.alert.next_due_date)
                            : null,
                        ]
                          .filter(Boolean)
                          .join(" · ") || "—"}
                      </dd>
                    </div>
                  </dl>

                  {schedule.notes ? (
                    <p className="text-xs text-slate-500">{schedule.notes}</p>
                  ) : null}
                </div>

                <div className="mt-4 border-t border-slate-100 pt-3">
                  <button
                    type="button"
                    onClick={() => handleQuickDone(schedule)}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-slate-800"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Registrar hecho
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <ScheduleFormModal
        open={scheduleModalOpen}
        motorcycleId={motorcycle.id}
        trackingMode={motorcycle.tracking_mode}
        editingSchedule={editingSchedule}
        onClose={() => {
          setScheduleModalOpen(false);
          setEditingSchedule(null);
        }}
      />

      <MaintenanceLogModal
        open={Boolean(quickLogPrefill)}
        motorcycleId={motorcycle.id}
        trackingMode={motorcycle.tracking_mode}
        currentKm={motorcycle.current_km}
        currentHours={motorcycle.current_hours}
        initialScheduleId={quickLogPrefill?.scheduleId ?? null}
        prefill={quickLogPrefill}
        onClose={() => setQuickLogPrefill(null)}
      />

      <ConfirmDialog
        open={Boolean(deletingSchedule)}
        title="Eliminar intervalo"
        message={
          deletingSchedule
            ? `¿Seguro que quieres eliminar "${deletingSchedule.title}"? El historial de mantenimientos ya registrados se conservará.`
            : ""
        }
        confirmLabel="Eliminar"
        isLoading={deleteScheduleMutation.isPending}
        errorMessage={deleteError}
        onConfirm={() => void handleConfirmDelete()}
        onClose={() => setDeletingSchedule(null)}
      />
    </div>
  );
}
