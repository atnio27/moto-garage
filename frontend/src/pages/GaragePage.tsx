import { Link } from "react-router-dom";
import { Bike, Plus } from "lucide-react";

import { MotorcycleCard } from "../components/garage/MotorcycleCard";
import { useMotorcycles } from "../hooks/useMotorcycles";
import { ApiError } from "../lib/api";

export function GaragePage() {
  const { data: motorcycles, isLoading, isError, error, refetch } =
    useMotorcycles();

  const errorMessage =
    error instanceof ApiError
      ? error.message
      : "No se pudieron cargar tus motos.";

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Mi garaje
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Fichas, contadores, fotos de referencia y renders de estudio de tus
            motos.
          </p>
        </div>

        <Link
          to="/garage/new"
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-slate-800"
        >
          <Plus className="h-4 w-4" />
          Añadir moto
        </Link>
      </header>

      {isLoading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[1, 2, 3].map((item) => (
            <div
              key={item}
              className="h-72 animate-pulse rounded-2xl border border-slate-200 bg-white"
            />
          ))}
        </div>
      ) : isError ? (
        <div className="rounded-2xl border border-rose-200 bg-white p-6 text-center">
          <p className="text-sm font-medium text-rose-700">{errorMessage}</p>
          <button
            type="button"
            onClick={() => void refetch()}
            className="mt-4 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
          >
            Reintentar
          </button>
        </div>
      ) : !motorcycles || motorcycles.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center shadow-xs">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-600">
            <Bike className="h-6 w-6" />
          </div>
          <h2 className="mt-3 text-lg font-bold text-slate-900">
            Aún no hay motos en el garaje
          </h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">
            Da de alta tu moto para registrar kilómetros o horas de motor,
            reglajes y sus fotos.
          </p>
          <Link
            to="/garage/new"
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800"
          >
            <Plus className="h-4 w-4" />
            Añadir moto
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {motorcycles.map((moto) => (
            <MotorcycleCard key={moto.id} motorcycle={moto} />
          ))}
        </div>
      )}
    </div>
  );
}
