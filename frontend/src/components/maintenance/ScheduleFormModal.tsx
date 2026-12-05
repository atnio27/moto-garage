import { useEffect, useState, type FormEvent } from "react";

import {
  useCreateSchedule,
  useUpdateSchedule,
} from "../../hooks/useMaintenance";
import { ApiError } from "../../lib/api";
import {
  MAINTENANCE_CATEGORIES_ORDERED,
  MAINTENANCE_CATEGORY_LABELS,
  type MaintenanceCategory,
  type MaintenanceSchedule,
} from "../../types/maintenance";
import type { TrackingMode } from "../../types/motorcycle";
import { Modal } from "../garage/Modal";

interface ScheduleFormModalProps {
  open: boolean;
  motorcycleId: string;
  trackingMode: TrackingMode;
  editingSchedule?: MaintenanceSchedule | null;
  onClose: () => void;
}

export function ScheduleFormModal({
  open,
  motorcycleId,
  trackingMode,
  editingSchedule = null,
  onClose,
}: ScheduleFormModalProps) {
  const isEditing = Boolean(editingSchedule);
  const createMutation = useCreateSchedule(motorcycleId);
  const updateMutation = useUpdateSchedule(motorcycleId);

  const [category, setCategory] = useState<MaintenanceCategory>("oil_change");
  const [title, setTitle] = useState("");
  const [intervalKm, setIntervalKm] = useState("");
  const [intervalHours, setIntervalHours] = useState("");
  const [intervalMonths, setIntervalMonths] = useState("");
  const [warningKm, setWarningKm] = useState("500");
  const [warningHours, setWarningHours] = useState("5");
  const [warningDays, setWarningDays] = useState("30");
  const [lastDoneDate, setLastDoneDate] = useState("");
  const [lastDoneKm, setLastDoneKm] = useState("");
  const [lastDoneHours, setLastDoneHours] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [notes, setNotes] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);

  const showKm = trackingMode === "km" || trackingMode === "both";
  const showHours = trackingMode === "hours" || trackingMode === "both";

  useEffect(() => {
    if (!open) {
      return;
    }
    setLocalError(null);

    if (editingSchedule) {
      setCategory(editingSchedule.category);
      setTitle(editingSchedule.title);
      setIntervalKm(
        editingSchedule.interval_km !== null
          ? String(editingSchedule.interval_km)
          : "",
      );
      setIntervalHours(
        editingSchedule.interval_hours !== null
          ? String(editingSchedule.interval_hours)
          : "",
      );
      setIntervalMonths(
        editingSchedule.interval_months !== null
          ? String(editingSchedule.interval_months)
          : "",
      );
      setWarningKm(String(editingSchedule.warning_km));
      setWarningHours(String(editingSchedule.warning_hours));
      setWarningDays(String(editingSchedule.warning_days));
      setLastDoneDate(editingSchedule.last_done_date ?? "");
      setLastDoneKm(
        editingSchedule.last_done_km !== null
          ? String(editingSchedule.last_done_km)
          : "",
      );
      setLastDoneHours(
        editingSchedule.last_done_hours !== null
          ? String(editingSchedule.last_done_hours)
          : "",
      );
      setIsActive(editingSchedule.is_active);
      setNotes(editingSchedule.notes ?? "");
      return;
    }

    setCategory("oil_change");
    setTitle(MAINTENANCE_CATEGORY_LABELS.oil_change);
    setIntervalKm(showKm ? "6000" : "");
    setIntervalHours(showHours && !showKm ? "15" : "");
    setIntervalMonths("12");
    setWarningKm("500");
    setWarningHours("5");
    setWarningDays("30");
    setLastDoneDate("");
    setLastDoneKm("");
    setLastDoneHours("");
    setIsActive(true);
    setNotes("");
  }, [open, editingSchedule, showKm, showHours]);

  const handleCategoryChange = (nextCategory: MaintenanceCategory) => {
    const prevDefault = MAINTENANCE_CATEGORY_LABELS[category];
    setCategory(nextCategory);
    if (!title.trim() || title.trim() === prevDefault) {
      setTitle(MAINTENANCE_CATEGORY_LABELS[nextCategory]);
    }
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setLocalError(null);

    const cleanedTitle = title.trim();
    if (!cleanedTitle) {
      setLocalError("Indica un título para este intervalo.");
      return;
    }

    const parseOptionalInt = (raw: string, positive: boolean, label: string) => {
      if (raw.trim() === "") {
        return null;
      }
      const value = Number(raw);
      if (!Number.isInteger(value) || (positive ? value <= 0 : value < 0)) {
        throw new Error(
          positive
            ? `${label} debe ser un entero mayor que 0.`
            : `${label} debe ser un entero mayor o igual que 0.`,
        );
      }
      return value;
    };

    const parseOptionalDecimal = (
      raw: string,
      positive: boolean,
      label: string,
    ) => {
      if (raw.trim() === "") {
        return null;
      }
      const value = Number(raw.replace(",", "."));
      if (Number.isNaN(value) || (positive ? value <= 0 : value < 0)) {
        throw new Error(
          positive
            ? `${label} debe ser un número mayor que 0.`
            : `${label} debe ser un número mayor o igual que 0.`,
        );
      }
      return Math.round(value * 10) / 10;
    };

    let payload;
    try {
      const parsedIntervalKm = parseOptionalInt(
        intervalKm,
        true,
        "El intervalo en km",
      );
      const parsedIntervalHours = parseOptionalDecimal(
        intervalHours,
        true,
        "El intervalo en horas",
      );
      const parsedIntervalMonths = parseOptionalInt(
        intervalMonths,
        true,
        "El intervalo en meses",
      );

      if (
        parsedIntervalKm === null &&
        parsedIntervalHours === null &&
        parsedIntervalMonths === null
      ) {
        setLocalError(
          "Define al menos un intervalo por kilómetros, horas o meses.",
        );
        return;
      }

      payload = {
        category,
        title: cleanedTitle,
        interval_km: parsedIntervalKm,
        interval_hours: parsedIntervalHours,
        interval_months: parsedIntervalMonths,
        warning_km: parseOptionalInt(warningKm, false, "El aviso en km") ?? 500,
        warning_hours:
          parseOptionalDecimal(warningHours, false, "El aviso en horas") ?? 5,
        warning_days:
          parseOptionalInt(warningDays, false, "El aviso en días") ?? 30,
        last_done_date: lastDoneDate || null,
        last_done_km: parseOptionalInt(
          lastDoneKm,
          false,
          "Los km del último mantenimiento",
        ),
        last_done_hours: parseOptionalDecimal(
          lastDoneHours,
          false,
          "Las horas del último mantenimiento",
        ),
        is_active: isActive,
        notes: notes.trim() || null,
      };
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : "Datos no válidos.");
      return;
    }

    try {
      if (editingSchedule) {
        await updateMutation.mutateAsync({
          scheduleId: editingSchedule.id,
          payload,
        });
      } else {
        await createMutation.mutateAsync(payload);
      }
      onClose();
    } catch (err) {
      if (err instanceof ApiError) {
        setLocalError(err.message);
      } else {
        setLocalError("No se pudo guardar el intervalo. Inténtalo de nuevo.");
      }
    }
  };

  const isSaving = createMutation.isPending || updateMutation.isPending;

  return (
    <Modal
      open={open}
      title={isEditing ? "Editar intervalo" : "Nuevo intervalo"}
      onClose={onClose}
      size="lg"
    >
      <form onSubmit={(event) => void handleSubmit(event)} className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="sch-category"
              className="block text-xs font-semibold text-slate-700"
            >
              Categoría
            </label>
            <select
              id="sch-category"
              value={category}
              onChange={(event) =>
                handleCategoryChange(event.target.value as MaintenanceCategory)
              }
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none"
            >
              {MAINTENANCE_CATEGORIES_ORDERED.map((cat) => (
                <option key={cat} value={cat}>
                  {MAINTENANCE_CATEGORY_LABELS[cat]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="sch-title"
              className="block text-xs font-semibold text-slate-700"
            >
              Título
            </label>
            <input
              id="sch-title"
              type="text"
              required
              maxLength={120}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Ej. Cambio de aceite y filtro"
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none"
            />
          </div>
        </div>

        <fieldset className="rounded-xl border border-slate-200 p-3">
          <legend className="px-1 text-xs font-semibold text-slate-700">
            Frecuencia (al menos una)
          </legend>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label
                htmlFor="sch-int-km"
                className="block text-xs text-slate-600"
              >
                Cada (km)
              </label>
              <input
                id="sch-int-km"
                type="number"
                min={1}
                step={1}
                value={intervalKm}
                onChange={(event) => setIntervalKm(event.target.value)}
                placeholder="6000"
                className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm text-slate-900"
              />
            </div>
            <div>
              <label
                htmlFor="sch-int-hours"
                className="block text-xs text-slate-600"
              >
                Cada (horas)
              </label>
              <input
                id="sch-int-hours"
                type="number"
                min="0.5"
                step="0.5"
                value={intervalHours}
                onChange={(event) => setIntervalHours(event.target.value)}
                placeholder="15"
                className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm text-slate-900"
              />
            </div>
            <div>
              <label
                htmlFor="sch-int-months"
                className="block text-xs text-slate-600"
              >
                Cada (meses)
              </label>
              <input
                id="sch-int-months"
                type="number"
                min={1}
                step={1}
                value={intervalMonths}
                onChange={(event) => setIntervalMonths(event.target.value)}
                placeholder="12"
                className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm text-slate-900"
              />
            </div>
          </div>
        </fieldset>

        <fieldset className="rounded-xl border border-slate-200 p-3">
          <legend className="px-1 text-xs font-semibold text-slate-700">
            Aviso anticipado
          </legend>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label
                htmlFor="sch-warn-km"
                className="block text-xs text-slate-600"
              >
                Avisar a (km)
              </label>
              <input
                id="sch-warn-km"
                type="number"
                min={0}
                step={50}
                value={warningKm}
                onChange={(event) => setWarningKm(event.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm text-slate-900"
              />
            </div>
            <div>
              <label
                htmlFor="sch-warn-hours"
                className="block text-xs text-slate-600"
              >
                Avisar a (horas)
              </label>
              <input
                id="sch-warn-hours"
                type="number"
                min={0}
                step="0.5"
                value={warningHours}
                onChange={(event) => setWarningHours(event.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm text-slate-900"
              />
            </div>
            <div>
              <label
                htmlFor="sch-warn-days"
                className="block text-xs text-slate-600"
              >
                Avisar a (días)
              </label>
              <input
                id="sch-warn-days"
                type="number"
                min={0}
                step={1}
                value={warningDays}
                onChange={(event) => setWarningDays(event.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm text-slate-900"
              />
            </div>
          </div>
        </fieldset>

        <fieldset className="rounded-xl border border-slate-200 p-3">
          <legend className="px-1 text-xs font-semibold text-slate-700">
            Última vez realizado (opcional)
          </legend>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label
                htmlFor="sch-last-date"
                className="block text-xs text-slate-600"
              >
                Fecha
              </label>
              <input
                id="sch-last-date"
                type="date"
                value={lastDoneDate}
                onChange={(event) => setLastDoneDate(event.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm text-slate-900"
              />
            </div>
            <div>
              <label
                htmlFor="sch-last-km"
                className="block text-xs text-slate-600"
              >
                Kilómetros
              </label>
              <input
                id="sch-last-km"
                type="number"
                min={0}
                step={1}
                value={lastDoneKm}
                onChange={(event) => setLastDoneKm(event.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm text-slate-900"
              />
            </div>
            <div>
              <label
                htmlFor="sch-last-hours"
                className="block text-xs text-slate-600"
              >
                Horas
              </label>
              <input
                id="sch-last-hours"
                type="number"
                min={0}
                step="0.1"
                value={lastDoneHours}
                onChange={(event) => setLastDoneHours(event.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm text-slate-900"
              />
            </div>
          </div>
        </fieldset>

        <div>
          <label
            htmlFor="sch-notes"
            className="block text-xs font-semibold text-slate-700"
          >
            Notas (opcional)
          </label>
          <textarea
            id="sch-notes"
            rows={2}
            maxLength={2000}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            placeholder="Tipo de aceite recomendado, referencia de filtro o detalle útil."
            className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none"
          />
        </div>

        <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
          <input
            type="checkbox"
            checked={isActive}
            onChange={(event) => setIsActive(event.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-slate-900"
          />
          Intervalo activo en el cálculo de alertas
        </label>

        {localError ? (
          <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
            {localError}
          </p>
        ) : null}

        <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={isSaving}
            className="rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60"
          >
            {isSaving
              ? "Guardando..."
              : isEditing
                ? "Guardar cambios"
                : "Crear intervalo"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
