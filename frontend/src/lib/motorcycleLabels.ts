import type {
  MotorcycleCategory,
  RenderJobStatus,
  TrackingMode,
} from "../types/motorcycle";

export const CATEGORY_LABELS: Record<MotorcycleCategory, string> = {
  enduro: "Enduro",
  trail: "Trail",
  naked: "Naked",
  sport: "Deportiva",
  scooter: "Scooter",
  custom: "Custom",
  touring: "Turismo",
  other: "Otra",
};

export const CATEGORY_OPTIONS: Array<{
  value: MotorcycleCategory;
  label: string;
}> = [
  { value: "enduro", label: "Enduro" },
  { value: "trail", label: "Trail" },
  { value: "naked", label: "Naked" },
  { value: "sport", label: "Deportiva" },
  { value: "scooter", label: "Scooter" },
  { value: "custom", label: "Custom" },
  { value: "touring", label: "Turismo" },
  { value: "other", label: "Otra" },
];

export const TRACKING_MODE_LABELS: Record<TrackingMode, string> = {
  km: "Solo kilómetros",
  hours: "Solo horas de uso",
  both: "Kilómetros y horas",
};

export const TRACKING_MODE_OPTIONS: Array<{
  value: TrackingMode;
  label: string;
}> = [
  { value: "km", label: "Solo kilómetros" },
  { value: "hours", label: "Solo horas de uso" },
  { value: "both", label: "Kilómetros y horas" },
];

const kmFormatter = new Intl.NumberFormat("es-ES", {
  maximumFractionDigits: 0,
});

const hoursFormatter = new Intl.NumberFormat("es-ES", {
  minimumFractionDigits: 0,
  maximumFractionDigits: 1,
});

export function formatKm(km: number): string {
  return `${kmFormatter.format(km)} km`;
}

export function formatHours(hours: number): string {
  return `${hoursFormatter.format(hours)} h`;
}

export function isRenderActive(
  status: RenderJobStatus | null | undefined,
): boolean {
  return status === "queued" || status === "processing";
}
