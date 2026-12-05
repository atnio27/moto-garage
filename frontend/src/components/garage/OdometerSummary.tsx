import { Clock, Gauge } from "lucide-react";

import { formatHours, formatKm } from "../../lib/motorcycleLabels";
import type { TrackingMode } from "../../types/motorcycle";

interface OdometerSummaryProps {
  trackingMode: TrackingMode;
  currentKm: number;
  currentHours: number;
  size?: "sm" | "md";
}

export function OdometerSummary({
  trackingMode,
  currentKm,
  currentHours,
  size = "sm",
}: OdometerSummaryProps) {
  const showKm = trackingMode === "km" || trackingMode === "both";
  const showHours = trackingMode === "hours" || trackingMode === "both";
  const textClass = size === "md" ? "text-base font-semibold" : "text-xs font-medium";

  return (
    <div className={`flex flex-wrap items-center gap-3 text-slate-700 ${textClass}`}>
      {showKm ? (
        <span className="inline-flex items-center gap-1.5">
          <Gauge className="h-4 w-4 text-slate-400" />
          {formatKm(currentKm)}
        </span>
      ) : null}
      {showHours ? (
        <span className="inline-flex items-center gap-1.5">
          <Clock className="h-4 w-4 text-slate-400" />
          {formatHours(currentHours)}
        </span>
      ) : null}
    </div>
  );
}
