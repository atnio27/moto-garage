import { useState, type FormEvent } from "react";
import { Check, FileText, Pencil, X } from "lucide-react";

import { useUpdateMotorcycle } from "../../hooks/useMotorcycles";
import { ApiError } from "../../lib/api";
import type { MotorcycleDetail } from "../../types/motorcycle";

interface SetupNotesCardProps {
  motorcycle: MotorcycleDetail;
}

export function SetupNotesCard({ motorcycle }: SetupNotesCardProps) {
  const [editing, setEditing] = useState(false);
  const [notes, setNotes] = useState("");
  const updateMutation = useUpdateMotorcycle(motorcycle.id);

  const startEdit = () => {
    setNotes(motorcycle.setup_notes ?? "");
    updateMutation.reset();
    setEditing(true);
  };

  const handleSave = async (event: FormEvent) => {
    event.preventDefault();
    try {
      await updateMutation.mutateAsync({
        setup_notes: notes.trim() || null,
      });
      setEditing(false);
    } catch {
      // El error se muestra desde updateMutation.error.
    }
  };

  const serverError =
    updateMutation.error instanceof ApiError
      ? updateMutation.error.message
      : updateMutation.error
        ? "No se pudieron guardar las notas."
        : null;

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <FileText className="h-4 w-4 text-slate-500" />
          <h2 className="text-sm font-semibold text-slate-900">
            Notas de puesta a punto
          </h2>
        </div>

        {!editing ? (
          <button
            type="button"
            onClick={startEdit}
            className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold text-sky-700 transition hover:bg-sky-50"
          >
            <Pencil className="h-3.5 w-3.5" />
            Editar
          </button>
        ) : null}
      </div>

      {!editing ? (
        <p className="whitespace-pre-line text-sm leading-relaxed text-slate-700">
          {motorcycle.setup_notes ||
            "Sin notas de reglajes todavía. Apunta aquí sensaciones, desarrollos probados o ajustes de salida."}
        </p>
      ) : (
        <form onSubmit={(e) => void handleSave(e)} className="space-y-3">
          <textarea
            rows={4}
            maxLength={4000}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Anota tus sensaciones, presiones según terreno, carburación o ajustes recientes..."
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none"
          />

          {serverError ? (
            <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
              {serverError}
            </p>
          ) : null}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <X className="h-3.5 w-3.5" />
              Cancelar
            </button>
            <button
              type="submit"
              disabled={updateMutation.isPending}
              className="inline-flex items-center gap-1 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
            >
              <Check className="h-3.5 w-3.5" />
              {updateMutation.isPending ? "Guardando..." : "Guardar"}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
