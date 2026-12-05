import { useState, type FormEvent } from "react";

import {
  CATEGORY_OPTIONS,
  TRACKING_MODE_OPTIONS,
} from "../../lib/motorcycleLabels";
import type {
  MotorcycleCategory,
  MotorcycleCreateInput,
  MotorcycleDetail,
  TrackingMode,
} from "../../types/motorcycle";

interface MotorcycleFormProps {
  initial?: MotorcycleDetail;
  submitLabel: string;
  isSubmitting: boolean;
  errorMessage: string | null;
  onSubmit: (payload: MotorcycleCreateInput) => void;
  onCancel: () => void;
}

export function MotorcycleForm({
  initial,
  submitLabel,
  isSubmitting,
  errorMessage,
  onSubmit,
  onCancel,
}: MotorcycleFormProps) {
  const [brand, setBrand] = useState(initial?.brand ?? "");
  const [model, setModel] = useState(initial?.model ?? "");
  const [nickname, setNickname] = useState(initial?.nickname ?? "");
  const [year, setYear] = useState(
    initial ? String(initial.year) : String(new Date().getFullYear()),
  );
  const [displacementCc, setDisplacementCc] = useState(
    initial ? String(initial.displacement_cc) : "",
  );
  const [category, setCategory] = useState<MotorcycleCategory>(
    initial?.category ?? "naked",
  );
  const [colorScheme, setColorScheme] = useState(initial?.color_scheme ?? "");
  const [licensePlate, setLicensePlate] = useState(initial?.license_plate ?? "");
  const [trackingMode, setTrackingMode] = useState<TrackingMode>(
    initial?.tracking_mode ?? "km",
  );
  const [currentKm, setCurrentKm] = useState(
    initial ? String(initial.current_km) : "0",
  );
  const [currentHours, setCurrentHours] = useState(
    initial ? String(initial.current_hours) : "0",
  );
  const [isPrimary, setIsPrimary] = useState(initial?.is_primary ?? false);

  const [frontTireBar, setFrontTireBar] = useState(
    initial?.specs.front_tire_bar != null
      ? String(initial.specs.front_tire_bar)
      : "",
  );
  const [rearTireBar, setRearTireBar] = useState(
    initial?.specs.rear_tire_bar != null
      ? String(initial.specs.rear_tire_bar)
      : "",
  );
  const [gearing, setGearing] = useState(initial?.specs.gearing ?? "");
  const [oilType, setOilType] = useState(initial?.specs.oil_type ?? "");
  const [tireModel, setTireModel] = useState(initial?.specs.tire_model ?? "");
  const [suspensionNotes, setSuspensionNotes] = useState(
    initial?.specs.suspension_notes ?? "",
  );
  const [setupNotes, setSetupNotes] = useState(initial?.setup_notes ?? "");
  const [validationError, setValidationError] = useState<string | null>(null);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    setValidationError(null);

    const trimmedBrand = brand.trim();
    const trimmedModel = model.trim();
    if (!trimmedBrand || !trimmedModel) {
      setValidationError("Marca y modelo son obligatorios.");
      return;
    }

    const parsedYear = Number(year);
    if (!Number.isInteger(parsedYear) || parsedYear < 1950 || parsedYear > 2030) {
      setValidationError("El año debe estar entre 1950 y 2030.");
      return;
    }

    const parsedCc = Number(displacementCc);
    if (!Number.isInteger(parsedCc) || parsedCc < 1 || parsedCc > 3000) {
      setValidationError("La cilindrada debe estar entre 1 y 3000 cc.");
      return;
    }

    const parsedKm = Number(currentKm || "0");
    if (!Number.isInteger(parsedKm) || parsedKm < 0) {
      setValidationError("Los kilómetros deben ser un número entero positivo.");
      return;
    }

    const parsedHours = Number((currentHours || "0").replace(",", "."));
    if (!Number.isFinite(parsedHours) || parsedHours < 0) {
      setValidationError("Las horas de uso no pueden ser negativas.");
      return;
    }

    const parsedFront = frontTireBar.trim()
      ? Number(frontTireBar.replace(",", "."))
      : null;
    if (
      parsedFront !== null &&
      (!Number.isFinite(parsedFront) || parsedFront < 0.5 || parsedFront > 5)
    ) {
      setLocalRangeError();
      return;
    }

    const parsedRear = rearTireBar.trim()
      ? Number(rearTireBar.replace(",", "."))
      : null;
    if (
      parsedRear !== null &&
      (!Number.isFinite(parsedRear) || parsedRear < 0.5 || parsedRear > 5)
    ) {
      setLocalRangeError();
      return;
    }

    function setLocalRangeError() {
      setValidationError("Las presiones deben estar entre 0,5 y 5 bar.");
    }

    onSubmit({
      brand: trimmedBrand,
      model: trimmedModel,
      nickname: nickname.trim() || null,
      year: parsedYear,
      displacement_cc: parsedCc,
      category,
      color_scheme: colorScheme.trim() || null,
      license_plate: licensePlate.trim() || null,
      tracking_mode: trackingMode,
      current_km: parsedKm,
      current_hours: parsedHours,
      is_primary: isPrimary,
      specs: {
        front_tire_bar: parsedFront,
        rear_tire_bar: parsedRear,
        gearing: gearing.trim() || null,
        oil_type: oilType.trim() || null,
        tire_model: tireModel.trim() || null,
        suspension_notes: suspensionNotes.trim() || null,
      },
      setup_notes: setupNotes.trim() || null,
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <h2 className="mb-4 text-base font-bold text-slate-900">
          Datos principales
        </h2>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Marca *
            </label>
            <input
              type="text"
              required
              maxLength={80}
              placeholder="KTM, Yamaha, Honda..."
              value={brand}
              onChange={(e) => setBrand(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Modelo *
            </label>
            <input
              type="text"
              required
              maxLength={120}
              placeholder="300 EXC TPI, MT-07..."
              value={model}
              onChange={(e) => setModel(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Apodo (opcional)
            </label>
            <input
              type="text"
              maxLength={80}
              placeholder="La naranja, La rutera..."
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Categoría *
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as MotorcycleCategory)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-sky-500 focus:outline-none"
            >
              {CATEGORY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Año *
            </label>
            <input
              type="number"
              required
              min={1950}
              max={2030}
              value={year}
              onChange={(e) => setYear(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Cilindrada (cc) *
            </label>
            <input
              type="number"
              required
              min={1}
              max={3000}
              placeholder="293"
              value={displacementCc}
              onChange={(e) => setDisplacementCc(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Colores / plásticos
            </label>
            <input
              type="text"
              maxLength={120}
              placeholder="Naranja y negro, llantas negras..."
              value={colorScheme}
              onChange={(e) => setColorScheme(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Matrícula (opcional)
            </label>
            <input
              type="text"
              maxLength={20}
              placeholder="1234 LMN"
              value={licensePlate}
              onChange={(e) => setLicensePlate(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-sky-500 focus:outline-none"
            />
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <h2 className="mb-4 text-base font-bold text-slate-900">
          Uso y contadores
        </h2>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Seguimiento por
            </label>
            <select
              value={trackingMode}
              onChange={(e) => setTrackingMode(e.target.value as TrackingMode)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-sky-500 focus:outline-none"
            >
              {TRACKING_MODE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Kilómetros actuales
            </label>
            <input
              type="number"
              min={0}
              step={1}
              value={currentKm}
              onChange={(e) => setCurrentKm(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Horas actuales
            </label>
            <input
              type="number"
              min={0}
              step={0.1}
              value={currentHours}
              onChange={(e) => setCurrentHours(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-sky-500 focus:outline-none"
            />
          </div>
        </div>

        <label className="mt-4 flex cursor-pointer items-center gap-2.5 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={isPrimary}
            onChange={(e) => setIsPrimary(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-sky-600 focus:ring-sky-500"
          />
          <span>Marcar como moto principal (se muestra destacada en Inicio)</span>
        </label>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <h2 className="mb-4 text-base font-bold text-slate-900">
          Ficha técnica y puesta a punto (opcional)
        </h2>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Presión delantera (bar)
            </label>
            <input
              type="number"
              step="0.05"
              min="0.5"
              max="5"
              placeholder="2.25"
              value={frontTireBar}
              onChange={(e) => setFrontTireBar(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Presión trasera (bar)
            </label>
            <input
              type="number"
              step="0.05"
              min="0.5"
              max="5"
              placeholder="2.50"
              value={rearTireBar}
              onChange={(e) => setRearTireBar(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Desarrollo
            </label>
            <input
              type="text"
              maxLength={40}
              placeholder="13/50"
              value={gearing}
              onChange={(e) => setGearing(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Aceite recomendado
            </label>
            <input
              type="text"
              maxLength={60}
              placeholder="10W-40 sintético"
              value={oilType}
              onChange={(e) => setOilType(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Neumáticos montados
            </label>
            <input
              type="text"
              maxLength={80}
              placeholder="Michelin Enduro Medium"
              value={tireModel}
              onChange={(e) => setTireModel(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Reglajes de suspensiones
            </label>
            <textarea
              rows={2}
              maxLength={500}
              value={suspensionNotes}
              onChange={(e) => setSuspensionNotes(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Notas de puesta a punto
            </label>
            <textarea
              rows={3}
              maxLength={4000}
              value={setupNotes}
              onChange={(e) => setSetupNotes(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-sky-500 focus:outline-none"
            />
          </div>
        </div>
      </section>

      {validationError || errorMessage ? (
        <p className="rounded-xl bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
          {validationError ?? errorMessage}
        </p>
      ) : null}

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
        >
          Cancelar
        </button>
        <button
          type="submit"
          disabled={isSubmitting}
          className="rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-slate-800 disabled:opacity-60"
        >
          {isSubmitting ? "Guardando..." : submitLabel}
        </button>
      </div>
    </form>
  );
}
