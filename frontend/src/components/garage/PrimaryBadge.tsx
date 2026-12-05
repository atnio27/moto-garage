import { Star } from "lucide-react";

export function PrimaryBadge() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/95 px-2.5 py-1 text-[11px] font-semibold text-slate-950">
      <Star className="h-3 w-3 fill-slate-950" />
      Principal
    </span>
  );
}
