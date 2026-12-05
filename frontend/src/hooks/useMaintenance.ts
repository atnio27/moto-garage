import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  applySchedulePresets,
  createMaintenanceLog,
  createSchedule,
  deleteMaintenanceLog,
  deleteMaintenanceReceipt,
  deleteSchedule,
  listAlerts,
  listMaintenanceLogs,
  listSchedules,
  updateMaintenanceLog,
  updateSchedule,
  uploadMaintenanceReceipt,
} from "../lib/maintenanceApi";
import type {
  MaintenanceLogCreateInput,
  MaintenanceLogUpdateInput,
  MaintenanceScheduleCreateInput,
  MaintenanceScheduleUpdateInput,
} from "../types/maintenance";

export function useSchedules(motorcycleId: string) {
  return useQuery({
    queryKey: ["schedules", motorcycleId],
    queryFn: () => listSchedules(motorcycleId),
    enabled: Boolean(motorcycleId),
  });
}

export function useMaintenanceLogs(motorcycleId: string) {
  return useQuery({
    queryKey: ["maintenance", motorcycleId],
    queryFn: () => listMaintenanceLogs(motorcycleId),
    enabled: Boolean(motorcycleId),
  });
}

export function useAlerts(options?: {
  motorcycleId?: string;
  includeOk?: boolean;
}) {
  return useQuery({
    queryKey: [
      "alerts",
      options?.motorcycleId ?? "all",
      Boolean(options?.includeOk),
    ],
    queryFn: () => listAlerts(options),
  });
}

export function useCreateSchedule(motorcycleId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: MaintenanceScheduleCreateInput) =>
      createSchedule(motorcycleId, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["schedules", motorcycleId] });
      void queryClient.invalidateQueries({ queryKey: ["alerts"] });
    },
  });
}

export function useUpdateSchedule(motorcycleId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      scheduleId,
      payload,
    }: {
      scheduleId: string;
      payload: MaintenanceScheduleUpdateInput;
    }) => updateSchedule(motorcycleId, scheduleId, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["schedules", motorcycleId] });
      void queryClient.invalidateQueries({ queryKey: ["alerts"] });
    },
  });
}

export function useDeleteSchedule(motorcycleId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (scheduleId: string) => deleteSchedule(motorcycleId, scheduleId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["schedules", motorcycleId] });
      void queryClient.invalidateQueries({ queryKey: ["alerts"] });
    },
  });
}

export function useApplySchedulePresets(motorcycleId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => applySchedulePresets(motorcycleId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["schedules", motorcycleId] });
      void queryClient.invalidateQueries({ queryKey: ["alerts"] });
    },
  });
}

export function useCreateMaintenanceLog(motorcycleId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: MaintenanceLogCreateInput) =>
      createMaintenanceLog(motorcycleId, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["motorcycles"] });
      void queryClient.invalidateQueries({ queryKey: ["motorcycles", motorcycleId] });
      void queryClient.invalidateQueries({ queryKey: ["maintenance", motorcycleId] });
      void queryClient.invalidateQueries({ queryKey: ["schedules", motorcycleId] });
      void queryClient.invalidateQueries({ queryKey: ["alerts"] });
    },
  });
}

export function useUpdateMaintenanceLog(motorcycleId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      logId,
      payload,
    }: {
      logId: string;
      payload: MaintenanceLogUpdateInput;
    }) => updateMaintenanceLog(motorcycleId, logId, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["motorcycles"] });
      void queryClient.invalidateQueries({ queryKey: ["motorcycles", motorcycleId] });
      void queryClient.invalidateQueries({ queryKey: ["maintenance", motorcycleId] });
      void queryClient.invalidateQueries({ queryKey: ["schedules", motorcycleId] });
      void queryClient.invalidateQueries({ queryKey: ["alerts"] });
    },
  });
}

export function useDeleteMaintenanceLog(motorcycleId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (logId: string) => deleteMaintenanceLog(motorcycleId, logId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["maintenance", motorcycleId] });
      void queryClient.invalidateQueries({ queryKey: ["schedules", motorcycleId] });
      void queryClient.invalidateQueries({ queryKey: ["alerts"] });
    },
  });
}

export function useUploadMaintenanceReceipt(motorcycleId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ logId, file }: { logId: string; file: File }) =>
      uploadMaintenanceReceipt(motorcycleId, logId, file),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["maintenance", motorcycleId] });
    },
  });
}

export function useDeleteMaintenanceReceipt(motorcycleId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (logId: string) => deleteMaintenanceReceipt(motorcycleId, logId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["maintenance", motorcycleId] });
    },
  });
}
