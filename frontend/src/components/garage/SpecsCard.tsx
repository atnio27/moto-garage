import { useState, type FormEvent } from "react";
import { Check, Pencil, Sliders, X } from "lucide-react";

import { useUpdateMotorcycle } from "../../hooks/useMotorcycles";
import { ApiError } from "../../lib/api";
import type { MotorcycleDetail, MotorcycleSpecs } from "../../types/motorcycle";

interface SpecsCardProps {
  motorcycle: MotorcycleDetail;
}

function formatPressure(value: number | null | undefined): string {
  if (value === null || value === undefined) {
    return "Sin definir";
  }
  return `${value} bar`;
}

export function SpecsCard({ motorcycle }: SpecsCardProps) {
  const [editing, setEditing] = useState(false);
  const [frontTire, setFrontTire] = useState("");
  const [rearTire, setRearTire] = useState("");
  const [gearing, setGearing] = useState("");
  const [oilType, setOilType] = useState("");
  const [tireModel, setTireModel] = useState("");
  const [suspensionNotes, setSuspensionNotes] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);

  const updateMutation = useUpdateMotorcycle(motorcycle.id);

  const startEdit = () => {
    const s = motorcycle.specs;
    setFrontTire(s.front_tire_bar != null ? String(s.front_tire_bar) : "");
    setRearTire(s.rear_tire_bar != null ? String(s.rear_tire_bar) : "");
    setGearing(s.gearing ?? "");
    setOilType(s.oil_type ?? "");
    setTireModel(s.tire_model ?? "");
    setSuspensionNotes(s.suspension_notes ?? "");
    setLocalError(null);
    updateMutation.reset();
    setEditing(true);
  };

  const handleSave = async (event: FormEvent) => {
    event.preventDefault();
    setLocalError(null);

    const parsedFront = frontTire.trim()
      ? Number(frontTire.replace(",", "."))
      : null;
    const parsedRear = rearTire.trim()
      ? Number(rearTire.replace(",", "."))
      : null;

    if (
      parsedFront !== null &&
      (!Number.isFinite(parsedFront) || parsedFront < 0.5 || parsedFront > 5)
    ) {
      setLocalError("La presión delantera debe estar entre 0,5 y 5 bar.");
      return;
    }

    if (
      parsedRear !== null &&
      (!Number.isFinite(parsedRear) || parsedRear < 0.5 || parsedRear > 5)
    ) {
      setLocalError("La presión trasera debe estar entre 0,5 y 5 bar.");
      return;
    }

    const specs: MotorcycleSpecs = {
      front_tire_bar: parsedFront,
      rear_tire_bar: parsedRear,
      gearing: gearing.trim() || null,
      oil_type: oilType.trim() || null,
      tire_model: tireModel.trim() || null,
      suspension_notes: suspensionNotes.trim() || null,
    };

    try {
      await updateMutation.mutateAsync({ specs });
      setEditing(false);
    } catch {
      // El error se muestra desde updateMutation.error.
    }
  };

  const s = motorcycle.specs;
  const serverError =
    updateMutation.error instanceof ApiError
      ? updateMutation.error.message
      : updateMutation.error
        ? "No se pudo guardar la ficha técnica."
        : null;

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sliders className="h-4 w-4 text-slate-500" />
          <h2 className="text-sm font-semibold text-slate-900">
            Ficha técnica de reglajes
          </h2>
        </div>

        {!editing ? (
          <button
            type="button"
            onClick={startEdit}
            className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold text-sky-700 transition hover:bg-sky-50"
          >
            <Pencil className="h-3.5 w-3.5" />
            Editar
          </button>
        ) : null}
      </div>

      {!editing ? (
        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-xl bg-slate-50 p-3">
            <p className="text-[11px] font-medium text-slate-500">
              Presión delantera
            </p>
            <p className="mt-0.5 text-sm font-semibold text-slate-900">
              {formatPressure(s.front_tire_bar)}
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 p-3">
            <p className="text-[11px] font-medium text-slate-500">
              Presión trasera
            </p>
            <p className="mt-0.5 text-sm font-semibold text-slate-900">
              {formatPressure(s.rear_tire_bar)}
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 p-3">
            <p className="text-[11px] font-medium text-slate-500">Desarrollo</p>
            <p className="mt-0.5 text-sm font-semibold text-slate-900">
              {s.gearing || "Sin definir"}
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 p-3">
            <p className="text-[11px] font-medium text-slate-500">Aceite</p>
            <p className="mt-0.5 text-sm font-semibold text-slate-900">
              {s.oil_type || "Sin definir"}
            </p>
          </div>
          <div className="col-span-2 rounded-xl bg-slate-50 p-3">
            <p className="text-[11px] font-medium text-slate-500">Neumáticos</p>
            <p className="mt-0.5 text-sm font-semibold text-slate-900">
              {s.tire_model || "Sin definir"}
            </p>
          </div>
          <div className="col-span-2 rounded-xl bg-slate-50 p-3">
            <p className="text-[11px] font-medium text-slate-500">
              Suspensiones
            </p>
            <p className="mt-0.5 text-sm text-slate-800">
              {s.suspension_notes || "Sin anotaciones"}
            </p>
          </div>
        </div>
      ) : (
        <form onSubmit={(e) => void handleSave(e)} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Presión del. (bar)
              </label>
              <input
                type="number"
                step="0.05"
                min="0.5"
                max="5"
                placeholder="2.25"
                value={frontTire}
                onChange={(e) => setFrontTire(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Presión tras. (bar)
              </label>
              <input
                type="number"
                step="0.05"
                min="0.5"
                max="5"
                placeholder="2.50"
                value={rearTire}
                onChange={(e) => setRearTire(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Desarrollo (piñón/corona)
              </label>
              <input
                type="text"
                maxLength={40}
                placeholder="13/50"
                value={gearing}
                onChange={(e) => setGearing(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Aceite
              </label>
              <input
                type="text"
                maxLength={60}
                placeholder="10W-40 sintético"
                value={oilType}
                onChange={(e) => setOilType(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Modelo de neumáticos
            </label>
            <input
              type="text"
              maxLength={80}
              placeholder="Michelin Road 6"
              value={tireModel}
              onChange={(e) => setTireModel(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Reglajes de suspensiones
            </label>
            <textarea
              rows={2}
              maxLength={500}
              placeholder="Clics de compresión, rebote, precarga..."
              value={suspensionNotes}
              onChange={(e) => setSuspensionNotes(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
            />
          </div>

          {localError || serverError ? (
            <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
              {localError ?? serverError}
            </p>
          ) : null}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <X className="h-3.5 w-3.5" />
              Cancelar
            </button>
            <button
              type="submit"
              disabled={updateMutation.isPending}
              className="inline-flex items-center gap-1 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
            >
              <Check className="h-3.5 w-3.5" />
              {updateMutation.isPending ? "Guardando..." : "Guardar"}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
