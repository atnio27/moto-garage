import { apiJson } from "./api";
import type {
  AlertsSummaryResponse,
  ApplyPresetsResponse,
  MaintenanceLog,
  MaintenanceLogCreateInput,
  MaintenanceLogListResponse,
  MaintenanceLogUpdateInput,
  MaintenanceSchedule,
  MaintenanceScheduleCreateInput,
  MaintenanceScheduleUpdateInput,
} from "../types/maintenance";

export function listSchedules(
  motorcycleId: string,
): Promise<MaintenanceSchedule[]> {
  return apiJson<MaintenanceSchedule[]>(
    `/api/v1/motorcycles/${motorcycleId}/schedules`,
    { method: "GET" },
  );
}

export function createSchedule(
  motorcycleId: string,
  payload: MaintenanceScheduleCreateInput,
): Promise<MaintenanceSchedule> {
  return apiJson<MaintenanceSchedule>(
    `/api/v1/motorcycles/${motorcycleId}/schedules`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
  );
}

export function updateSchedule(
  motorcycleId: string,
  scheduleId: string,
  payload: MaintenanceScheduleUpdateInput,
): Promise<MaintenanceSchedule> {
  return apiJson<MaintenanceSchedule>(
    `/api/v1/motorcycles/${motorcycleId}/schedules/${scheduleId}`,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    },
  );
}

export function deleteSchedule(
  motorcycleId: string,
  scheduleId: string,
): Promise<void> {
  return apiJson<void>(
    `/api/v1/motorcycles/${motorcycleId}/schedules/${scheduleId}`,
    { method: "DELETE" },
  );
}

export function applySchedulePresets(
  motorcycleId: string,
): Promise<ApplyPresetsResponse> {
  return apiJson<ApplyPresetsResponse>(
    `/api/v1/motorcycles/${motorcycleId}/schedules/apply-presets`,
    { method: "POST" },
  );
}

export function listMaintenanceLogs(
  motorcycleId: string,
): Promise<MaintenanceLogListResponse> {
  return apiJson<MaintenanceLogListResponse>(
    `/api/v1/motorcycles/${motorcycleId}/maintenance`,
    { method: "GET" },
  );
}

export function createMaintenanceLog(
  motorcycleId: string,
  payload: MaintenanceLogCreateInput,
): Promise<MaintenanceLog> {
  return apiJson<MaintenanceLog>(
    `/api/v1/motorcycles/${motorcycleId}/maintenance`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
  );
}

export function updateMaintenanceLog(
  motorcycleId: string,
  logId: string,
  payload: MaintenanceLogUpdateInput,
): Promise<MaintenanceLog> {
  return apiJson<MaintenanceLog>(
    `/api/v1/motorcycles/${motorcycleId}/maintenance/${logId}`,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    },
  );
}

export function deleteMaintenanceLog(
  motorcycleId: string,
  logId: string,
): Promise<void> {
  return apiJson<void>(
    `/api/v1/motorcycles/${motorcycleId}/maintenance/${logId}`,
    { method: "DELETE" },
  );
}

export function uploadMaintenanceReceipt(
  motorcycleId: string,
  logId: string,
  file: File,
): Promise<MaintenanceLog> {
  const formData = new FormData();
  formData.append("receipt", file);
  return apiJson<MaintenanceLog>(
    `/api/v1/motorcycles/${motorcycleId}/maintenance/${logId}/receipt`,
    {
      method: "POST",
      body: formData,
    },
  );
}

export function deleteMaintenanceReceipt(
  motorcycleId: string,
  logId: string,
): Promise<void> {
  return apiJson<void>(
    `/api/v1/motorcycles/${motorcycleId}/maintenance/${logId}/receipt`,
    { method: "DELETE" },
  );
}

export function listAlerts(params?: {
  motorcycleId?: string;
  includeOk?: boolean;
}): Promise<AlertsSummaryResponse> {
  const search = new URLSearchParams();
  if (params?.motorcycleId) {
    search.set("motorcycle_id", params.motorcycleId);
  }
  if (params?.includeOk) {
    search.set("include_ok", "true");
  }
  const query = search.toString();
  const path = query ? `/api/v1/alerts?${query}` : "/api/v1/alerts";
  return apiJson<AlertsSummaryResponse>(path, { method: "GET" });
}
