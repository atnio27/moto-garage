import { ALERT_STATUS_LABELS, type AlertStatus } from "../../types/maintenance";

interface AlertStatusBadgeProps {
  status: AlertStatus;
}

const STATUS_STYLES: Record<AlertStatus, string> = {
  ok: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200",
  upcoming: "bg-amber-50 text-amber-800 ring-1 ring-amber-200",
  overdue: "bg-rose-50 text-rose-700 ring-1 ring-rose-200",
};

export function AlertStatusBadge({ status }: AlertStatusBadgeProps) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_STYLES[status]}`}
    >
      {ALERT_STATUS_LABELS[status]}
    </span>
  );
}

export function getProgressBarColor(status: AlertStatus): string {
  if (status === "overdue") {
    return "bg-rose-500";
  }
  if (status === "upcoming") {
    return "bg-amber-500";
  }
  return "bg-emerald-500";
}
