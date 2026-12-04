export type IndicatorTone = "green" | "amber" | "red" | "neutral";

interface StatusCardProps {
  title: string;
  description: string;
  badgeText: string;
  tone: IndicatorTone;
}

const TONE_STYLES: Record<
  IndicatorTone,
  { badge: string; dot: string; border: string }
> = {
  green: {
    badge: "bg-emerald-100 text-emerald-800",
    dot: "bg-emerald-500",
    border: "border-emerald-200",
  },
  amber: {
    badge: "bg-amber-100 text-amber-800",
    dot: "bg-amber-500",
    border: "border-amber-200",
  },
  red: {
    badge: "bg-rose-100 text-rose-800",
    dot: "bg-rose-500",
    border: "border-rose-200",
  },
  neutral: {
    badge: "bg-slate-100 text-slate-700",
    dot: "bg-slate-400",
    border: "border-slate-200",
  },
};

export function StatusCard({
  title,
  description,
  badgeText,
  tone,
}: StatusCardProps) {
  const styles = TONE_STYLES[tone];

  return (
    <article
      className={`rounded-2xl border bg-white p-4 shadow-xs transition-colors ${styles.border}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-slate-900">{title}</h2>
          <p className="mt-1 text-sm text-slate-600">{description}</p>
        </div>

        <span
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${styles.badge}`}
        >
          <span className={`h-2 w-2 rounded-full ${styles.dot}`} />
          {badgeText}
        </span>
      </div>
    </article>
  );
}
