import { useState } from "react";
import {
  Calendar,
  Download,
  ExternalLink,
  FileText,
  Gauge,
  Paperclip,
  Pencil,
  Plus,
  Trash2,
  Wrench,
  X,
} from "lucide-react";

import {
  useDeleteMaintenanceLog,
  useDeleteMaintenanceReceipt,
  useMaintenanceLogs,
  useUploadMaintenanceReceipt,
} from "../../hooks/useMaintenance";
import { ApiError } from "../../lib/api";
import {
  formatCurrencyEur,
  formatDateEs,
  formatFileSize,
  MAINTENANCE_CATEGORY_LABELS,
  PERFORMED_BY_LABELS,
  type MaintenanceLog,
} from "../../types/maintenance";
import type { MotorcycleDetail } from "../../types/motorcycle";
import { ConfirmDialog } from "../garage/ConfirmDialog";
import { MaintenanceLogModal } from "./MaintenanceLogModal";

interface MaintenanceHistoryTabProps {
  motorcycle: MotorcycleDetail;
}

const MAX_RECEIPT_SIZE = 10 * 1024 * 1024;

export function MaintenanceHistoryTab({
  motorcycle,
}: MaintenanceHistoryTabProps) {
  const { data, isLoading, isError, error, refetch } = useMaintenanceLogs(
    motorcycle.id,
  );
  const deleteLogMutation = useDeleteMaintenanceLog(motorcycle.id);
  const uploadReceiptMutation = useUploadMaintenanceReceipt(motorcycle.id);
  const deleteReceiptMutation = useDeleteMaintenanceReceipt(motorcycle.id);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingLog, setEditingLog] = useState<MaintenanceLog | null>(null);
  const [deletingLog, setDeletingLog] = useState<MaintenanceLog | null>(null);
  const [receiptError, setReceiptError] = useState<string | null>(null);
  const [busyReceiptLogId, setBusyReceiptLogId] = useState<string | null>(null);

  const handleOpenCreate = () => {
    setEditingLog(null);
    setModalOpen(true);
  };

  const handleOpenEdit = (log: MaintenanceLog) => {
    setEditingLog(log);
    setModalOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!deletingLog) {
      return;
    }
    try {
      await deleteLogMutation.mutateAsync(deletingLog.id);
      setDeletingLog(null);
    } catch {
      // El mensaje se muestra en el diálogo.
    }
  };

  const handleReceiptUpload = async (logId: string, file: File) => {
    setReceiptError(null);
    if (file.size > MAX_RECEIPT_SIZE) {
      setReceiptError("El archivo adjunto supera el máximo de 10 MB.");
      return;
    }
    setBusyReceiptLogId(logId);
    try {
      await uploadReceiptMutation.mutateAsync({ logId, file });
    } catch (err) {
      setReceiptError(
        err instanceof ApiError
          ? err.message
          : "No se pudo subir la factura. Inténtalo de nuevo.",
      );
    } finally {
      setBusyReceiptLogId(null);
    }
  };

  const handleReceiptDelete = async (logId: string) => {
    setReceiptError(null);
    setBusyReceiptLogId(logId);
    try {
      await deleteReceiptMutation.mutateAsync(logId);
    } catch (err) {
      setReceiptError(
        err instanceof ApiError
          ? err.message
          : "No se pudo eliminar la factura adjunta.",
      );
    } finally {
      setBusyReceiptLogId(null);
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-3">
        <div className="h-24 animate-pulse rounded-2xl bg-white" />
        <div className="h-32 animate-pulse rounded-2xl bg-white" />
        <div className="h-32 animate-pulse rounded-2xl bg-white" />
      </div>
    );
  }

  if (isError) {
    const message =
      error instanceof ApiError
        ? error.message
        : "No se pudo cargar el historial de mantenimientos.";
    return (
      <div className="rounded-2xl border border-rose-200 bg-white p-6 text-center shadow-xs">
        <p className="text-sm font-medium text-rose-700">{message}</p>
        <button
          type="button"
          onClick={() => void refetch()}
          className="mt-3 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white"
        >
          Reintentar
        </button>
      </div>
    );
  }

  const items = data?.items ?? [];
  const totalCount = data?.total_count ?? 0;
  const totalCost = data?.total_cost ?? 0;

  const deleteError =
    deleteLogMutation.error instanceof ApiError
      ? deleteLogMutation.error.message
      : deleteLogMutation.error
        ? "No se pudo eliminar el registro."
        : null;

  return (
    <div className="space-y-5">
      <section className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div className="grid grid-cols-2 gap-6 sm:flex sm:items-center sm:gap-8">
          <div>
            <p className="text-xs font-medium text-slate-500">Gasto acumulado</p>
            <p className="mt-0.5 text-2xl font-bold tracking-tight text-slate-900">
              {formatCurrencyEur(totalCost)}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Operaciones</p>
            <p className="mt-0.5 text-2xl font-bold tracking-tight text-slate-900">
              {totalCount}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleOpenCreate}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-slate-800"
        >
          <Plus className="h-4 w-4" />
          Registrar mantenimiento
        </button>
      </section>

      {receiptError ? (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
          <span>{receiptError}</span>
          <button
            type="button"
            onClick={() => setReceiptError(null)}
            aria-label="Cerrar aviso"
            className="text-rose-500 hover:text-rose-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : null}

      {items.length === 0 ? (
        <section className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center shadow-xs">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-600">
            <Wrench className="h-6 w-6" />
          </div>
          <h2 className="mt-3 text-base font-bold text-slate-900">
            Sin mantenimientos registrados
          </h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">
            Anota cada cambio de aceite, revisión o factura para llevar el
            historial completo y saber cuánto te cuesta mantener la moto.
          </p>
          <button
            type="button"
            onClick={handleOpenCreate}
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-slate-800"
          >
            <Plus className="h-4 w-4" />
            Registrar el primero
          </button>
        </section>
      ) : (
        <div className="space-y-3">
          {items.map((log) => {
            const isReceiptBusy = busyReceiptLogId === log.id;
            return (
              <article
                key={log.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                        {MAINTENANCE_CATEGORY_LABELS[log.category]}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          log.performed_by === "workshop"
                            ? "bg-sky-50 text-sky-700 ring-1 ring-sky-200"
                            : "bg-slate-50 text-slate-600 ring-1 ring-slate-200"
                        }`}
                      >
                        {PERFORMED_BY_LABELS[log.performed_by]}
                        {log.performed_by === "workshop" && log.workshop_name
                          ? ` · ${log.workshop_name}`
                          : ""}
                      </span>
                    </div>

                    <h3 className="text-base font-bold text-slate-900">
                      {log.title}
                    </h3>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5" />
                        {formatDateEs(log.performed_at)}
                      </span>
                      {log.odometer_km !== null ? (
                        <span className="inline-flex items-center gap-1">
                          <Gauge className="h-3.5 w-3.5" />
                          {log.odometer_km.toLocaleString("es-ES")} km
                        </span>
                      ) : null}
                      {log.engine_hours !== null ? (
                        <span className="inline-flex items-center gap-1">
                          <Gauge className="h-3.5 w-3.5" />
                          {Number.isInteger(log.engine_hours)
                            ? `${log.engine_hours} h`
                            : `${log.engine_hours.toFixed(1).replace(".", ",")} h`}
                        </span>
                      ) : null}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3 sm:flex-col sm:items-end">
                    <p className="text-base font-bold text-slate-900">
                      {formatCurrencyEur(log.cost)}
                    </p>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleOpenEdit(log)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Editar
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingLog(log)}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Borrar
                      </button>
                    </div>
                  </div>
                </div>

                {log.parts_used || log.notes ? (
                  <div className="mt-3 space-y-1.5 border-t border-slate-100 pt-3 text-xs text-slate-600">
                    {log.parts_used ? (
                      <p>
                        <span className="font-semibold text-slate-800">
                          Recambios:
                        </span>{" "}
                        {log.parts_used}
                      </p>
                    ) : null}
                    {log.notes ? (
                      <p className="whitespace-pre-line">{log.notes}</p>
                    ) : null}
                  </div>
                ) : null}

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                  {log.receipt_url ? (
                    <div className="flex flex-wrap items-center gap-2">
                      {log.receipt_mime_type === "application/pdf" ? (
                        <a
                          href={log.receipt_url}
                          download={log.receipt_filename || "factura.pdf"}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-800 transition hover:bg-slate-200"
                        >
                          <FileText className="h-3.5 w-3.5 text-sky-700" />
                          Descargar factura
                          {log.receipt_size_bytes
                            ? ` (${formatFileSize(log.receipt_size_bytes)})`
                            : ""}
                          <Download className="h-3 w-3 text-slate-500" />
                        </a>
                      ) : (
                        <a
                          href={log.receipt_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-800 transition hover:bg-slate-200"
                        >
                          <FileText className="h-3.5 w-3.5 text-sky-700" />
                          Ver factura
                          {log.receipt_size_bytes
                            ? ` (${formatFileSize(log.receipt_size_bytes)})`
                            : ""}
                          <ExternalLink className="h-3 w-3 text-slate-500" />
                        </a>
                      )}

                      <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50">
                        <Paperclip className="h-3.5 w-3.5" />
                        {isReceiptBusy ? "Subiendo..." : "Sustituir"}
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp,application/pdf"
                          disabled={isReceiptBusy}
                          className="sr-only"
                          onChange={(event) => {
                            const file = event.target.files?.[0];
                            if (file) {
                              void handleReceiptUpload(log.id, file);
                            }
                            event.target.value = "";
                          }}
                        />
                      </label>

                      <button
                        type="button"
                        disabled={isReceiptBusy}
                        onClick={() => void handleReceiptDelete(log.id)}
                        className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-50 disabled:opacity-60"
                      >
                        <X className="h-3.5 w-3.5" />
                        Quitar factura
                      </button>
                    </div>
                  ) : (
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-dashed border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:border-slate-400 hover:bg-slate-50">
                      <Paperclip className="h-3.5 w-3.5" />
                      {isReceiptBusy
                        ? "Subiendo factura..."
                        : "Adjuntar factura o ticket (foto o PDF)"}
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,application/pdf"
                        disabled={isReceiptBusy}
                        className="sr-only"
                        onChange={(event) => {
                          const file = event.target.files?.[0];
                          if (file) {
                            void handleReceiptUpload(log.id, file);
                          }
                          event.target.value = "";
                        }}
                      />
                    </label>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      <MaintenanceLogModal
        open={modalOpen}
        motorcycleId={motorcycle.id}
        trackingMode={motorcycle.tracking_mode}
        currentKm={motorcycle.current_km}
        currentHours={motorcycle.current_hours}
        editingLog={editingLog}
        onClose={() => {
          setModalOpen(false);
          setEditingLog(null);
        }}
      />

      <ConfirmDialog
        open={Boolean(deletingLog)}
        title="Eliminar mantenimiento"
        message={
          deletingLog
            ? `¿Seguro que quieres eliminar "${deletingLog.title}"? Si tiene factura adjunta también se borrará.`
            : ""
        }
        confirmLabel="Eliminar"
        isLoading={deleteLogMutation.isPending}
        errorMessage={deleteError}
        onConfirm={() => void handleConfirmDelete()}
        onClose={() => setDeletingLog(null)}
      />
    </div>
  );
}
