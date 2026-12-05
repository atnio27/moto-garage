import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";

import { MotorcycleForm } from "../components/garage/MotorcycleForm";
import {
  useCreateMotorcycle,
  useMotorcycle,
  useUpdateMotorcycle,
} from "../hooks/useMotorcycles";
import { ApiError } from "../lib/api";
import type { MotorcycleCreateInput } from "../types/motorcycle";

export function MotorcycleFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();

  const {
    data: existing,
    isLoading,
    isError,
  } = useMotorcycle(id ?? "");

  const createMutation = useCreateMotorcycle();
  const updateMutation = useUpdateMotorcycle(id ?? "");

  const handleSubmit = async (payload: MotorcycleCreateInput) => {
    if (isEdit && id) {
      const updated = await updateMutation.mutateAsync(payload);
      navigate(`/garage/${updated.id}`, { replace: true });
      return;
    }

    const created = await createMutation.mutateAsync(payload);
    navigate(`/garage/${created.id}`, { replace: true });
  };

  if (isEdit && isLoading) {
    return (
      <div className="h-96 animate-pulse rounded-2xl border border-slate-200 bg-white" />
    );
  }

  if (isEdit && (isError || !existing)) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center">
        <p className="text-sm font-medium text-rose-700">
          No se encontró la moto que intentas editar.
        </p>
        <Link
          to="/garage"
          className="mt-4 inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          Volver al garaje
        </Link>
      </div>
    );
  }

  const activeError = isEdit ? updateMutation.error : createMutation.error;
  const errorMessage =
    activeError instanceof ApiError
      ? activeError.message
      : activeError
        ? "No se pudo guardar la moto."
        : null;

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <Link
          to={isEdit && id ? `/garage/${id}` : "/garage"}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 transition hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" />
          {isEdit ? "Volver a la ficha" : "Volver al garaje"}
        </Link>

        <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
          {isEdit ? "Editar ficha de moto" : "Añadir moto al garaje"}
        </h1>
      </div>

      <MotorcycleForm
        initial={existing}
        submitLabel={isEdit ? "Guardar cambios" : "Guardar moto"}
        isSubmitting={createMutation.isPending || updateMutation.isPending}
        errorMessage={errorMessage}
        onSubmit={(payload) => void handleSubmit(payload)}
        onCancel={() => navigate(isEdit && id ? `/garage/${id}` : "/garage")}
      />
    </div>
  );
}
