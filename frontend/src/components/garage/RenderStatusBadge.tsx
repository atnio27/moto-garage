import { isRenderActive } from "../../lib/motorcycleLabels";
import type { RenderJobStatus } from "../../types/motorcycle";

interface RenderStatusBadgeProps {
  status: RenderJobStatus | null | undefined;
}

export function RenderStatusBadge({ status }: RenderStatusBadgeProps) {
  if (!isRenderActive(status)) {
    return null;
  }

  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-500/90 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-xs">
      <span className="h-2 w-2 animate-pulse rounded-full bg-white" />
      Generando imagen
    </span>
  );
}
