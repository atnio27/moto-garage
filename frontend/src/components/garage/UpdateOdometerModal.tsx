import { useEffect, useState, type FormEvent } from "react";

import { useUpdateMotorcycle } from "../../hooks/useMotorcycles";
import { ApiError } from "../../lib/api";
import type { MotorcycleDetail } from "../../types/motorcycle";
import { Modal } from "./Modal";

interface UpdateOdometerModalProps {
  open: boolean;
  motorcycle: MotorcycleDetail;
  onClose: () => void;
}

export function UpdateOdometerModal({
  open,
  motorcycle,
  onClose,
}: UpdateOdometerModalProps) {
  const showKm =
    motorcycle.tracking_mode === "km" || motorcycle.tracking_mode === "both";
  const showHours =
    motorcycle.tracking_mode === "hours" || motorcycle.tracking_mode === "both";

  const [kmValue, setKmValue] = useState(String(motorcycle.current_km));
  const [hoursValue, setHoursValue] = useState(String(motorcycle.current_hours));
  const [validationError, setValidationError] = useState<string | null>(null);

  const updateMutation = useUpdateMotorcycle(motorcycle.id);

  useEffect(() => {
    if (open) {
      setKmValue(String(motorcycle.current_km));
      setHoursValue(String(motorcycle.current_hours));
      setValidationError(null);
      updateMutation.reset();
    }
  }, [open, motorcycle.current_km, motorcycle.current_hours]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setValidationError(null);

    const payload: { current_km?: number; current_hours?: number } = {};

    if (showKm) {
      const parsedKm = Number(kmValue);
      if (!Number.isInteger(parsedKm) || parsedKm < 0) {
        setValidationError("Introduce un número entero válido de kilómetros.");
        return;
      }
      payload.current_km = parsedKm;
    }

    if (showHours) {
      const parsedHours = Number(hoursValue.replace(",", "."));
      if (!Number.isFinite(parsedHours) || parsedHours < 0) {
        setValidationError("Introduce un número válido de horas.");
        return;
      }
      payload.current_hours = parsedHours;
    }

    try {
      await updateMutation.mutateAsync(payload);
      onClose();
    } catch {
      // El error se muestra desde updateMutation.error.
    }
  };

  const serverError =
    updateMutation.error instanceof ApiError
      ? updateMutation.error.message
      : updateMutation.error
        ? "No se pudo actualizar el contador."
        : null;

  return (
    <Modal open={open} title="Actualizar km / horas" onClose={onClose}>
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        {showKm ? (
          <div>
            <label
              htmlFor="quick-km"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Kilómetros actuales
            </label>
            <input
              id="quick-km"
              type="number"
              min={0}
              step={1}
              value={kmValue}
              onChange={(e) => setKmValue(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20 focus:outline-none"
            />
          </div>
        ) : null}

        {showHours ? (
          <div>
            <label
              htmlFor="quick-hours"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Horas de uso actuales
            </label>
            <input
              id="quick-hours"
              type="number"
              min={0}
              step={0.1}
              value={hoursValue}
              onChange={(e) => setHoursValue(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20 focus:outline-none"
            />
          </div>
        ) : null}

        {validationError || serverError ? (
          <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
            {validationError ?? serverError}
          </p>
        ) : null}

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={updateMutation.isPending}
            className="rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60"
          >
            {updateMutation.isPending ? "Guardando..." : "Guardar"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
