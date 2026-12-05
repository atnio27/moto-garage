import { Link } from "react-router-dom";
import { Bell, Wrench } from "lucide-react";

interface ComingSoonPageProps {
  section: "alerts" | "assistant";
}

const SECTION_COPY = {
  alerts: {
    phase: "Próximamente · Fase 2",
    title: "Alertas de mantenimiento y gastos",
    description:
      "Aquí tendrás avisos automáticos por kilómetros u horas para cambios de aceite, kit de arrastre, neumáticos, revisiones periódicas e ITV, además de exportación de historial en PDF.",
    icon: Bell,
  },
  assistant: {
    phase: "Próximamente · Fase 3",
    title: "Asistente mecánico con manuales",
    description:
      "Aquí podrás subir el manual PDF de tu moto y preguntar pares de apriete, capacidades de aceite, holguras de válvulas o pasos de mantenimiento con respuestas en tiempo real.",
    icon: Wrench,
  },
} as const;

export function ComingSoonPage({ section }: ComingSoonPageProps) {
  const copy = SECTION_COPY[section];
  const Icon = copy.icon;

  return (
    <div className="mx-auto max-w-2xl rounded-3xl border border-slate-200 bg-white p-6 text-center shadow-xs sm:p-10">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-sky-50 text-sky-700">
        <Icon className="h-6 w-6" />
      </div>

      <p className="mt-4 text-xs font-semibold tracking-wider text-sky-700 uppercase">
        {copy.phase}
      </p>
      <h1 className="mt-1 text-2xl font-bold text-slate-900">{copy.title}</h1>
      <p className="mt-2 text-sm leading-relaxed text-slate-600">
        {copy.description}
      </p>

      <Link
        to="/garage"
        className="mt-6 inline-flex items-center justify-center rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800"
      >
        Ir a mi garaje
      </Link>
    </div>
  );
}
