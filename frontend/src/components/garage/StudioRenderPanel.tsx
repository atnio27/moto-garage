import { RefreshCw, Sparkles } from "lucide-react";

import { useRequestMotorcycleRender } from "../../hooks/useMotorcycles";
import { ApiError } from "../../lib/api";
import { isRenderActive } from "../../lib/motorcycleLabels";
import type { MotorcycleDetail } from "../../types/motorcycle";
import { MotorcycleImage } from "./MotorcycleImage";

interface StudioRenderPanelProps {
  motorcycle: MotorcycleDetail;
}

export function StudioRenderPanel({ motorcycle }: StudioRenderPanelProps) {
  const renderMutation = useRequestMotorcycleRender(motorcycle.id);

  const active = isRenderActive(motorcycle.render_job?.status);
  const hasAiRender = motorcycle.ai_render !== null;
  const remaining = Math.max(
    0,
    motorcycle.daily_renders_limit - motorcycle.daily_renders_used,
  );
  const quotaExhausted = remaining <= 0;
  const disabled =
    !motorcycle.ai_render_enabled ||
    active ||
    quotaExhausted ||
    renderMutation.isPending;

  const handleGenerate = () => {
    renderMutation.mutate(hasAiRender);
  };

  const mutationError =
    renderMutation.error instanceof ApiError
      ? renderMutation.error.message
      : renderMutation.error
        ? "No se pudo solicitar la generación de la imagen."
        : null;

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
      <div className="relative">
        <MotorcycleImage
          src={motorcycle.primary_image_url}
          alt={`${motorcycle.brand} ${motorcycle.model}`}
          category={motorcycle.category}
        />

        {motorcycle.image_source === "ai_render" ? (
          <span className="absolute top-3 left-3 inline-flex items-center gap-1 rounded-full bg-slate-950/75 px-2.5 py-1 text-[11px] font-medium text-sky-300 backdrop-blur-xs">
            <Sparkles className="h-3 w-3" />
            Imagen de estudio IA
          </span>
        ) : null}

        {active ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/70 px-4 text-center backdrop-blur-[2px]">
            <div className="flex h-12 w-12 animate-pulse items-center justify-center rounded-2xl bg-sky-500/20 text-sky-300">
              <Sparkles className="h-6 w-6" />
            </div>
            <p className="mt-3 text-sm font-semibold text-white">
              Generando imagen de estudio...
            </p>
            <p className="mt-1 text-xs text-slate-300">
              Suele tardar unos segundos. Puedes seguir editando la ficha.
            </p>
          </div>
        ) : null}
      </div>

      <div className="space-y-3 p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-slate-900">
              Render de estudio
            </p>
            {motorcycle.ai_render_enabled ? (
              <p className="text-xs text-slate-500">
                Te quedan {remaining} de {motorcycle.daily_renders_limit} hoy
              </p>
            ) : (
              <p className="text-xs text-amber-700">
                La imagen de estudio con IA no está activada en el servidor.
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={handleGenerate}
            disabled={disabled}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {hasAiRender ? (
              <RefreshCw className={`h-4 w-4 ${active ? "animate-spin" : ""}`} />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            {active
              ? "Generando..."
              : hasAiRender
                ? "Regenerar"
                : "Generar imagen de estudio"}
          </button>
        </div>

        {motorcycle.render_job?.status === "failed" &&
        motorcycle.render_job.error_message ? (
          <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
            {motorcycle.render_job.error_message}
          </p>
        ) : null}

        {mutationError ? (
          <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
            {mutationError}
          </p>
        ) : null}
      </div>
    </section>
  );
}
