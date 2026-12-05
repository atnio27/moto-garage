import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { isRenderActive } from "../lib/motorcycleLabels";
import {
  createMotorcycle,
  deleteMotorcycle,
  deleteMotorcyclePhoto,
  getMotorcycle,
  listMotorcycles,
  requestMotorcycleRender,
  updateMotorcycle,
  uploadMotorcyclePhoto,
} from "../lib/motorcyclesApi";
import type {
  MotorcycleCreateInput,
  MotorcycleUpdateInput,
} from "../types/motorcycle";

export function useMotorcycles() {
  return useQuery({
    queryKey: ["motorcycles"],
    queryFn: listMotorcycles,
    refetchInterval: (query) => {
      const hasActive = query.state.data?.some((moto) =>
        isRenderActive(moto.render_status),
      );
      return hasActive ? 2500 : false;
    },
  });
}

export function useMotorcycle(id: string) {
  return useQuery({
    queryKey: ["motorcycles", id],
    queryFn: () => getMotorcycle(id),
    enabled: Boolean(id),
    refetchInterval: (query) => {
      const status = query.state.data?.render_job?.status;
      return isRenderActive(status) ? 2500 : false;
    },
  });
}

export function useCreateMotorcycle() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: MotorcycleCreateInput) => createMotorcycle(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["motorcycles"] });
      void queryClient.invalidateQueries({ queryKey: ["alerts"] });
    },
  });
}

export function useUpdateMotorcycle(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: MotorcycleUpdateInput) => updateMotorcycle(id, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["motorcycles"] });
      void queryClient.invalidateQueries({ queryKey: ["schedules", id] });
      void queryClient.invalidateQueries({ queryKey: ["alerts"] });
    },
  });
}

export function useDeleteMotorcycle() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteMotorcycle(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["motorcycles"] });
      void queryClient.invalidateQueries({ queryKey: ["schedules"] });
      void queryClient.invalidateQueries({ queryKey: ["alerts"] });
    },
  });
}

export function useUploadMotorcyclePhoto(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (file: File) => uploadMotorcyclePhoto(id, file),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["motorcycles"] });
    },
  });
}

export function useDeleteMotorcyclePhoto(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (assetId: string) => deleteMotorcyclePhoto(id, assetId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["motorcycles"] });
    },
  });
}

export function useRequestMotorcycleRender(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (force: boolean = false) => requestMotorcycleRender(id, force),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["motorcycles"] });
    },
  });
}
