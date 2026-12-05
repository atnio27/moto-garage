import { Link } from "react-router-dom";

import { CATEGORY_LABELS } from "../../lib/motorcycleLabels";
import type { MotorcycleSummary } from "../../types/motorcycle";
import { MotorcycleImage } from "./MotorcycleImage";
import { OdometerSummary } from "./OdometerSummary";
import { PrimaryBadge } from "./PrimaryBadge";
import { RenderStatusBadge } from "./RenderStatusBadge";

interface MotorcycleCardProps {
  motorcycle: MotorcycleSummary;
}

export function MotorcycleCard({ motorcycle }: MotorcycleCardProps) {
  const title = `${motorcycle.brand} ${motorcycle.model}`;

  return (
    <Link
      to={`/garage/${motorcycle.id}`}
      className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs transition hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md"
    >
      <div className="relative">
        <MotorcycleImage
          src={motorcycle.primary_image_url}
          alt={title}
          category={motorcycle.category}
        />

        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
          {motorcycle.is_primary ? <PrimaryBadge /> : null}
          <RenderStatusBadge status={motorcycle.render_status} />
        </div>

        <span className="absolute right-3 bottom-3 rounded-lg bg-slate-950/75 px-2 py-0.5 text-[11px] font-medium text-slate-200 backdrop-blur-xs">
          {CATEGORY_LABELS[motorcycle.category]}
        </span>
      </div>

      <div className="flex flex-1 flex-col justify-between gap-3 p-4">
        <div>
          <div className="flex items-start justify-between gap-2">
            <h2 className="text-base font-bold text-slate-900 group-hover:text-sky-700">
              {title}
            </h2>
            <span className="shrink-0 rounded-lg bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">
              {motorcycle.year}
            </span>
          </div>

          <p className="mt-0.5 text-xs text-slate-500">
            {motorcycle.nickname ? `${motorcycle.nickname} · ` : ""}
            {motorcycle.displacement_cc} cc
            {motorcycle.license_plate ? ` · ${motorcycle.license_plate}` : ""}
          </p>
        </div>

        <div className="border-t border-slate-100 pt-3">
          <OdometerSummary
            trackingMode={motorcycle.tracking_mode}
            currentKm={motorcycle.current_km}
            currentHours={motorcycle.current_hours}
          />
        </div>
      </div>
    </Link>
  );
}
