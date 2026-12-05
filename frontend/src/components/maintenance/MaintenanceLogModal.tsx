import { useEffect, useState, type FormEvent } from "react";
import { Paperclip, X } from "lucide-react";

import {
  useCreateMaintenanceLog,
  useUpdateMaintenanceLog,
  useUploadMaintenanceReceipt,
} from "../../hooks/useMaintenance";
import { ApiError } from "../../lib/api";
import {
  getTodayIsoDate,
  MAINTENANCE_CATEGORIES_ORDERED,
  MAINTENANCE_CATEGORY_LABELS,
  PERFORMED_BY_LABELS,
  type MaintenanceCategory,
  type MaintenanceLog,
  type PerformedBy,
} from "../../types/maintenance";
import type { TrackingMode } from "../../types/motorcycle";
import { Modal } from "../garage/Modal";

export interface MaintenanceLogPrefill {
  scheduleId?: string | null;
  category?: MaintenanceCategory;
  title?: string;
  odometerKm?: number | null;
  engineHours?: number | null;
}

interface MaintenanceLogModalProps {
  open: boolean;
  motorcycleId: string;
  motorcycleName?: string;
  trackingMode: TrackingMode;
  currentKm: number;
  currentHours: number;
  initialScheduleId?: string | null;
  editingLog?: MaintenanceLog | null;
  prefill?: MaintenanceLogPrefill | null;
  onClose: () => void;
}

const MAX_RECEIPT_SIZE = 10 * 1024 * 1024;

export function MaintenanceLogModal({
  open,
  motorcycleId,
  motorcycleName,
  trackingMode,
  currentKm,
  currentHours,
  initialScheduleId = null,
  editingLog = null,
  prefill = null,
  onClose,
}: MaintenanceLogModalProps) {
  const isEditing = Boolean(editingLog);
  const createMutation = useCreateMaintenanceLog(motorcycleId);
  const updateMutation = useUpdateMaintenanceLog(motorcycleId);
  const uploadReceiptMutation = useUploadMaintenanceReceipt(motorcycleId);

  const [category, setCategory] = useState<MaintenanceCategory>("oil_change");
  const [title, setTitle] = useState("");
  const [performedAt, setPerformedAt] = useState(getTodayIsoDate());
  const [odometerKm, setOdometerKm] = useState("");
  const [engineHours, setEngineHours] = useState("");
  const [cost, setCost] = useState("");
  const [performedBy, setPerformedBy] = useState<PerformedBy>("diy");
  const [workshopName, setWorkshopName] = useState("");
  const [partsUsed, setPartsUsed] = useState("");
  const [notes, setNotes] = useState("");
  const [scheduleId, setScheduleId] = useState("");
  const [syncOdometer, setSyncOdometer] = useState(true);
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);

  const showKm = trackingMode === "km" || trackingMode === "both";
  const showHours = trackingMode === "hours" || trackingMode === "both";

  useEffect(() => {
    if (!open) {
      return;
    }
    setLocalError(null);
    setReceiptFile(null);

    if (editingLog) {
      setCategory(editingLog.category);
      setTitle(editingLog.title);
      setPerformedAt(editingLog.performed_at);
      setOdometerKm(
        editingLog.odometer_km !== null ? String(editingLog.odometer_km) : "",
      );
      setEngineHours(
        editingLog.engine_hours !== null ? String(editingLog.engine_hours) : "",
      );
      setCost(editingLog.cost !== null ? String(editingLog.cost) : "");
      setPerformedBy(editingLog.performed_by);
      setWorkshopName(editingLog.workshop_name ?? "");
      setPartsUsed(editingLog.parts_used ?? "");
      setNotes(editingLog.notes ?? "");
      setScheduleId("");
      setSyncOdometer(false);
      return;
    }

    const defaultCategory = prefill?.category ?? "oil_change";
    setCategory(defaultCategory);
    setTitle(prefill?.title ?? MAINTENANCE_CATEGORY_LABELS[defaultCategory]);
    setPerformedAt(getTodayIsoDate());
    const initialKm =
      prefill?.odometerKm !== undefined ? prefill.odometerKm : currentKm;
    const initialHours =
      prefill?.engineHours !== undefined ? prefill.engineHours : currentHours;
    setOdometerKm(showKm && initialKm !== null ? String(initialKm) : "");
    setEngineHours(
      showHours && initialHours !== null ? String(initialHours) : "",
    );
    setCost("");
    setPerformedBy("diy");
    setWorkshopName("");
    setPartsUsed("");
    setNotes("");
    setScheduleId(initialScheduleId ?? prefill?.scheduleId ?? "");
    setSyncOdometer(true);
  }, [
    open,
    editingLog,
    initialScheduleId,
    prefill,
    currentKm,
    currentHours,
    showKm,
    showHours,
  ]);

  const handleCategoryChange = (nextCategory: MaintenanceCategory) => {
    const prevDefault = MAINTENANCE_CATEGORY_LABELS[category];
    setCategory(nextCategory);
    if (!isEditing && scheduleId && nextCategory !== prefill?.category) {
      setScheduleId("");
    }
    if (!title.trim() || title.trim() === prevDefault) {
      setTitle(MAINTENANCE_CATEGORY_LABELS[nextCategory]);
    }
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setLocalError(null);

    const cleanedTitle = title.trim();
    if (!cleanedTitle) {
      setLocalError("Indica un título para este mantenimiento.");
      return;
    }

    let parsedKm: number | null = null;
    if (odometerKm.trim() !== "") {
      const value = Number(odometerKm);
      if (!Number.isInteger(value) || value < 0) {
        setLocalError("Los kilómetros deben ser un número entero mayor o igual que 0.");
        return;
      }
      parsedKm = value;
    }

    let parsedHours: number | null = null;
    if (engineHours.trim() !== "") {
      const value = Number(engineHours.replace(",", "."));
      if (Number.isNaN(value) || value < 0) {
        setLocalError("Las horas de motor deben ser un número mayor o igual que 0.");
        return;
      }
      parsedHours = Math.round(value * 10) / 10;
    }

    let parsedCost: number | null = null;
    if (cost.trim() !== "") {
      const value = Number(cost.replace(",", "."));
      if (Number.isNaN(value) || value < 0) {
        setLocalError("El coste debe ser un importe mayor o igual que 0.");
        return;
      }
      parsedCost = Math.round(value * 100) / 100;
    }

    if (receiptFile && receiptFile.size > MAX_RECEIPT_SIZE) {
      setLocalError("La factura adjunta no puede superar los 10 MB.");
      return;
    }

    const basePayload = {
      category,
      title: cleanedTitle,
      performed_at: performedAt,
      odometer_km: parsedKm,
      engine_hours: parsedHours,
      cost: parsedCost,
      performed_by: performedBy,
      workshop_name: performedBy === "workshop" ? workshopName.trim() || null : null,
      parts_used: partsUsed.trim() || null,
      notes: notes.trim() || null,
    };

    try {
      let savedLog: MaintenanceLog;
      if (editingLog) {
        savedLog = await updateMutation.mutateAsync({
          logId: editingLog.id,
          payload: basePayload,
        });
      } else {
        savedLog = await createMutation.mutateAsync({
          ...basePayload,
          schedule_id: scheduleId || null,
          sync_odometer: syncOdometer,
        });
      }

      if (receiptFile) {
        await uploadReceiptMutation.mutateAsync({
          logId: savedLog.id,
          file: receiptFile,
        });
      }

      onClose();
    } catch (err) {
      if (err instanceof ApiError) {
        setLocalError(err.message);
      } else {
        setLocalError("No se pudo guardar el mantenimiento. Inténtalo de nuevo.");
      }
    }
  };

  const isSaving =
    createMutation.isPending ||
    updateMutation.isPending ||
    uploadReceiptMutation.isPending;

  const modalTitle = isEditing
    ? "Editar mantenimiento"
    : motorcycleName
      ? `Registrar mantenimiento · ${motorcycleName}`
      : "Registrar mantenimiento";

  return (
    <Modal open={open} title={modalTitle} onClose={onClose} size="lg">
      <form onSubmit={(event) => void handleSubmit(event)} className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="log-category"
              className="block text-xs font-semibold text-slate-700"
            >
              Categoría
            </label>
            <select
              id="log-category"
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
              htmlFor="log-date"
              className="block text-xs font-semibold text-slate-700"
            >
              Fecha
            </label>
            <input
              id="log-date"
              type="date"
              required
              value={performedAt}
              onChange={(event) => setPerformedAt(event.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="log-title"
            className="block text-xs font-semibold text-slate-700"
          >
            Título de la operación
          </label>
          <input
            id="log-title"
            type="text"
            required
            maxLength={120}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Ej. Cambio de aceite y filtro"
            className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {showKm ? (
            <div>
              <label
                htmlFor="log-km"
                className="block text-xs font-semibold text-slate-700"
              >
                Kilómetros
              </label>
              <input
                id="log-km"
                type="number"
                min={0}
                step={1}
                value={odometerKm}
                onChange={(event) => setOdometerKm(event.target.value)}
                placeholder={String(currentKm)}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none"
              />
            </div>
          ) : null}

          {showHours ? (
            <div>
              <label
                htmlFor="log-hours"
                className="block text-xs font-semibold text-slate-700"
              >
                Horas de motor
              </label>
              <input
                id="log-hours"
                type="number"
                min={0}
                step="0.1"
                value={engineHours}
                onChange={(event) => setEngineHours(event.target.value)}
                placeholder={String(currentHours)}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none"
              />
            </div>
          ) : null}

          <div>
            <label
              htmlFor="log-cost"
              className="block text-xs font-semibold text-slate-700"
            >
              Coste (€)
            </label>
            <input
              id="log-cost"
              type="number"
              min={0}
              step="0.01"
              value={cost}
              onChange={(event) => setCost(event.target.value)}
              placeholder="0,00"
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none"
            />
          </div>
        </div>

        {!isEditing && (showKm || showHours) ? (
          <label className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={syncOdometer}
              onChange={(event) => setSyncOdometer(event.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-slate-900"
            />
            Actualizar también el contador de la moto si estos valores son mayores
          </label>
        ) : null}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <span className="block text-xs font-semibold text-slate-700">
              Realizado por
            </span>
            <div className="mt-1 grid grid-cols-2 gap-2">
              {(["diy", "workshop"] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => setPerformedBy(option)}
                  className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                    performedBy === option
                      ? "border-slate-900 bg-slate-900 text-white"
                      : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  {PERFORMED_BY_LABELS[option]}
                </button>
              ))}
            </div>
          </div>

          {performedBy === "workshop" ? (
            <div>
              <label
                htmlFor="log-workshop"
                className="block text-xs font-semibold text-slate-700"
              >
                Nombre del taller
              </label>
              <input
                id="log-workshop"
                type="text"
                maxLength={120}
                value={workshopName}
                onChange={(event) => setWorkshopName(event.target.value)}
                placeholder="Ej. Motos Serrano"
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none"
              />
            </div>
          ) : null}
        </div>

        <div>
          <label
            htmlFor="log-parts"
            className="block text-xs font-semibold text-slate-700"
          >
            Recambios y consumibles (opcional)
          </label>
          <input
            id="log-parts"
            type="text"
            maxLength={500}
            value={partsUsed}
            onChange={(event) => setPartsUsed(event.target.value)}
            placeholder="Ej. Aceite 10W-40 (3 L), filtro HF204 y arandela"
            className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="log-notes"
            className="block text-xs font-semibold text-slate-700"
          >
            Notas técnicas (opcional)
          </label>
          <textarea
            id="log-notes"
            rows={2}
            maxLength={4000}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            placeholder="Observaciones, par de apriete o estado de las piezas sustituidas."
            className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700">
            Factura o ticket (opcional · JPEG, PNG, WebP o PDF hasta 10 MB)
          </label>
          <div className="mt-1 flex items-center gap-2">
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50">
              <Paperclip className="h-3.5 w-3.5" />
              {receiptFile ? "Cambiar archivo" : "Adjuntar factura"}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,application/pdf"
                className="sr-only"
                onChange={(event) => {
                  const selected = event.target.files?.[0] ?? null;
                  setReceiptFile(selected);
                  event.target.value = "";
                }}
              />
            </label>
            {receiptFile ? (
              <span className="inline-flex min-w-0 items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 py-1 text-xs text-slate-700">
                <span className="truncate">{receiptFile.name}</span>
                <button
                  type="button"
                  onClick={() => setReceiptFile(null)}
                  aria-label="Quitar archivo seleccionado"
                  className="text-slate-500 hover:text-slate-900"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </span>
            ) : null}
          </div>
        </div>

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
                : "Guardar mantenimiento"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
