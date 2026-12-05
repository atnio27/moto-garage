import type { MotorcycleCategory, TrackingMode } from "./motorcycle";

export type MaintenanceCategory =
  | "oil_change"
  | "oil_filter"
  | "air_filter"
  | "valve_clearance"
  | "chain_sprockets"
  | "tires"
  | "brakes"
  | "coolant"
  | "suspension"
  | "spark_plug"
  | "battery"
  | "itv"
  | "general_service"
  | "other";

export type PerformedBy = "diy" | "workshop";
export type AlertStatus = "ok" | "upcoming" | "overdue";
export type AlertDimension = "km" | "hours" | "date";

export interface AlertEvaluation {
  status: AlertStatus;
  urgency_reason: string;
  trigger_dimension: AlertDimension | null;
  has_history: boolean;
  progress_percent: number;
  next_due_km: number | null;
  remaining_km: number | null;
  next_due_hours: number | null;
  remaining_hours: number | null;
  next_due_date: string | null;
  remaining_days: number | null;
}

export interface MaintenanceSchedule {
  id: string;
  motorcycle_id: string;
  category: MaintenanceCategory;
  title: string;
  interval_km: number | null;
  interval_hours: number | null;
  interval_months: number | null;
  warning_km: number;
  warning_hours: number;
  warning_days: number;
  last_done_date: string | null;
  last_done_km: number | null;
  last_done_hours: number | null;
  is_active: boolean;
  notes: string | null;
  created_at: string;
  updated_at: string;
  alert: AlertEvaluation;
}

export interface MaintenanceScheduleCreateInput {
  category: MaintenanceCategory;
  title: string;
  interval_km?: number | null;
  interval_hours?: number | null;
  interval_months?: number | null;
  warning_km?: number;
  warning_hours?: number;
  warning_days?: number;
  last_done_date?: string | null;
  last_done_km?: number | null;
  last_done_hours?: number | null;
  is_active?: boolean;
  notes?: string | null;
}

export type MaintenanceScheduleUpdateInput = Partial<MaintenanceScheduleCreateInput>;

export interface ApplyPresetsResponse {
  created: MaintenanceSchedule[];
  skipped_categories: MaintenanceCategory[];
}

export interface MaintenanceLog {
  id: string;
  motorcycle_id: string;
  schedule_id: string | null;
  category: MaintenanceCategory;
  title: string;
  performed_at: string;
  odometer_km: number | null;
  engine_hours: number | null;
  cost: number | null;
  performed_by: PerformedBy;
  workshop_name: string | null;
  parts_used: string | null;
  notes: string | null;
  receipt_url: string | null;
  receipt_mime_type: string | null;
  receipt_filename: string | null;
  receipt_size_bytes: number | null;
  created_at: string;
  updated_at: string;
}

export interface MaintenanceLogListResponse {
  items: MaintenanceLog[];
  total_count: number;
  total_cost: number;
}

export interface MaintenanceLogCreateInput {
  category: MaintenanceCategory;
  title: string;
  performed_at: string;
  odometer_km?: number | null;
  engine_hours?: number | null;
  cost?: number | null;
  performed_by?: PerformedBy;
  workshop_name?: string | null;
  parts_used?: string | null;
  notes?: string | null;
  schedule_id?: string | null;
  sync_odometer?: boolean;
}

export type MaintenanceLogUpdateInput = Partial<
  Omit<MaintenanceLogCreateInput, "sync_odometer">
>;

export interface AlertMotorcycleRef {
  id: string;
  brand: string;
  model: string;
  nickname: string | null;
  category: MotorcycleCategory;
  tracking_mode: TrackingMode;
  current_km: number;
  current_hours: number;
}

export interface AlertItem {
  schedule_id: string;
  motorcycle: AlertMotorcycleRef;
  category: MaintenanceCategory;
  title: string;
  interval_km: number | null;
  interval_hours: number | null;
  interval_months: number | null;
  last_done_date: string | null;
  last_done_km: number | null;
  last_done_hours: number | null;
  alert: AlertEvaluation;
}

export interface AlertsSummaryResponse {
  overdue_count: number;
  upcoming_count: number;
  ok_count: number;
  total_schedules: number;
  items: AlertItem[];
}

export const MAINTENANCE_CATEGORY_LABELS: Record<MaintenanceCategory, string> = {
  oil_change: "Cambio de aceite",
  oil_filter: "Filtro de aceite",
  air_filter: "Filtro de aire",
  valve_clearance: "Reglaje de válvulas / pistón",
  chain_sprockets: "Kit de arrastre",
  tires: "Neumáticos",
  brakes: "Frenos",
  coolant: "Líquido refrigerante",
  suspension: "Suspensiones",
  spark_plug: "Bujía",
  battery: "Batería",
  itv: "ITV",
  general_service: "Revisión general",
  other: "Otro",
};

export const MAINTENANCE_CATEGORIES_ORDERED: MaintenanceCategory[] = [
  "oil_change",
  "oil_filter",
  "air_filter",
  "valve_clearance",
  "chain_sprockets",
  "tires",
  "brakes",
  "coolant",
  "suspension",
  "spark_plug",
  "battery",
  "itv",
  "general_service",
  "other",
];

export const PERFORMED_BY_LABELS: Record<PerformedBy, string> = {
  diy: "Hecho en casa",
  workshop: "Taller",
};

export const ALERT_STATUS_LABELS: Record<AlertStatus, string> = {
  ok: "Al día",
  upcoming: "Próximo",
  overdue: "Vencido",
};

export function formatCurrencyEur(value: number | null | undefined): string {
  if (value === null || value === undefined) {
    return "Sin importe";
  }
  return new Intl.NumberFormat("es-ES", {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatDateEs(isoDate: string | null | undefined): string {
  if (!isoDate) {
    return "Sin fecha";
  }
  const [year, month, day] = isoDate.split("-").map(Number);
  if (!year || !month || !day) {
    return isoDate;
  }
  const local = new Date(year, month - 1, day);
  return new Intl.DateTimeFormat("es-ES", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(local);
}

export function formatIntervalParts(schedule: {
  interval_km: number | null;
  interval_hours: number | null;
  interval_months: number | null;
}): string {
  const parts: string[] = [];
  if (schedule.interval_km !== null) {
    parts.push(`${schedule.interval_km.toLocaleString("es-ES")} km`);
  }
  if (schedule.interval_hours !== null) {
    const formatted = Number.isInteger(schedule.interval_hours)
      ? `${schedule.interval_hours} h`
      : `${schedule.interval_hours.toFixed(1).replace(".", ",")} h`;
    parts.push(formatted);
  }
  if (schedule.interval_months !== null) {
    parts.push(
      schedule.interval_months === 1
        ? "1 mes"
        : `${schedule.interval_months} meses`,
    );
  }
  return parts.length > 0 ? `Cada ${parts.join(" · ")}` : "Sin intervalo";
}

export function formatFileSize(bytes: number | null | undefined): string {
  if (!bytes || bytes <= 0) {
    return "";
  }
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(0)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1).replace(".", ",")} MB`;
}

export function getTodayIsoDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
