import { useRef, type ChangeEvent } from "react";
import { Camera, Plus, Trash2 } from "lucide-react";

import {
  useDeleteMotorcyclePhoto,
  useUploadMotorcyclePhoto,
} from "../../hooks/useMotorcycles";
import { ApiError } from "../../lib/api";
import type { MotorcycleDetail } from "../../types/motorcycle";

interface ReferencePhotoStripProps {
  motorcycle: MotorcycleDetail;
}

export function ReferencePhotoStrip({ motorcycle }: ReferencePhotoStripProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const uploadMutation = useUploadMotorcyclePhoto(motorcycle.id);
  const deleteMutation = useDeleteMotorcyclePhoto(motorcycle.id);

  const photos = motorcycle.reference_photos;
  const canUpload = photos.length < motorcycle.max_reference_photos;

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) {
      return;
    }
    uploadMutation.mutate(file);
  };

  const errorObj = uploadMutation.error ?? deleteMutation.error;
  const errorMessage =
    errorObj instanceof ApiError
      ? errorObj.message
      : errorObj
        ? "No se pudo completar la operación con la foto."
        : null;

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Camera className="h-4 w-4 text-slate-500" />
          <h2 className="text-sm font-semibold text-slate-900">
            Fotos reales de referencia
          </h2>
        </div>
        <span className="text-xs font-medium text-slate-500">
          {photos.length} / {motorcycle.max_reference_photos}
        </span>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={handleFileChange}
      />

      <div className="grid grid-cols-3 gap-2.5">
        {photos.map((photo, index) => (
          <div
            key={photo.id}
            className="group relative aspect-square overflow-hidden rounded-xl border border-slate-200 bg-slate-100"
          >
            <img
              src={photo.url}
              alt={`Foto de referencia ${index + 1}`}
              loading="lazy"
              className="h-full w-full object-cover"
            />
            <button
              type="button"
              onClick={() => deleteMutation.mutate(photo.id)}
              disabled={deleteMutation.isPending}
              aria-label="Eliminar foto de referencia"
              className="absolute top-1.5 right-1.5 rounded-lg bg-slate-950/75 p-1.5 text-white transition hover:bg-rose-600 disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}

        {canUpload ? (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={uploadMutation.isPending}
            className="flex aspect-square flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-2 text-center text-xs font-medium text-slate-600 transition hover:border-sky-400 hover:bg-sky-50/60 hover:text-sky-700 disabled:opacity-60"
          >
            <Plus className="h-5 w-5" />
            <span>{uploadMutation.isPending ? "Subiendo..." : "Añadir foto"}</span>
          </button>
        ) : null}
      </div>

      <p className="mt-2.5 text-xs text-slate-500">
        Sube hasta 3 fotos reales (JPEG, PNG o WebP, máximo 5 MB) para que la IA
        respete los colores, adhesivos y accesorios de tu moto.
      </p>

      {errorMessage ? (
        <p className="mt-2.5 rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
          {errorMessage}
        </p>
      ) : null}
    </section>
  );
}
