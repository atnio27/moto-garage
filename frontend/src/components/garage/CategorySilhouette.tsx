import { CATEGORY_LABELS } from "../../lib/motorcycleLabels";
import type { MotorcycleCategory } from "../../types/motorcycle";

interface CategorySilhouetteProps {
  category: MotorcycleCategory;
}

export function CategorySilhouette({ category }: CategorySilhouetteProps) {
  return (
    <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-slate-900 via-slate-900 to-slate-800 px-4 text-slate-400">
      <svg
        viewBox="0 0 180 96"
        className="h-20 w-36 text-slate-500/80"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <circle cx="40" cy="68" r="19" />
        <circle cx="140" cy="68" r="19" />
        <path d="M40 68L68 42H106L124 24H136" />
        <path d="M124 24L140 68" />
        <path d="M68 42L88 68H116" />
        <path d="M56 36H84L96 46" />
        <path d="M40 68L58 58" />
      </svg>
      <span className="mt-2 rounded-full bg-slate-800/90 px-2.5 py-0.5 text-[11px] font-medium tracking-wide text-slate-300">
        {CATEGORY_LABELS[category]}
      </span>
    </div>
  );
}
