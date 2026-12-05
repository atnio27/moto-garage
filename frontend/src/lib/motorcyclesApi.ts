import { apiJson } from "./api";
import type {
  MotorcycleAsset,
  MotorcycleCreateInput,
  MotorcycleDetail,
  MotorcycleSummary,
  MotorcycleUpdateInput,
  RenderResponse,
} from "../types/motorcycle";

export function listMotorcycles(): Promise<MotorcycleSummary[]> {
  return apiJson<MotorcycleSummary[]>("/api/v1/motorcycles", {
    method: "GET",
  });
}

export function getMotorcycle(id: string): Promise<MotorcycleDetail> {
  return apiJson<MotorcycleDetail>(`/api/v1/motorcycles/${id}`, {
    method: "GET",
  });
}

export function createMotorcycle(
  payload: MotorcycleCreateInput,
): Promise<MotorcycleDetail> {
  return apiJson<MotorcycleDetail>("/api/v1/motorcycles", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function updateMotorcycle(
  id: string,
  payload: MotorcycleUpdateInput,
): Promise<MotorcycleDetail> {
  return apiJson<MotorcycleDetail>(`/api/v1/motorcycles/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export function deleteMotorcycle(id: string): Promise<void> {
  return apiJson<void>(`/api/v1/motorcycles/${id}`, {
    method: "DELETE",
  });
}

export function uploadMotorcyclePhoto(
  id: string,
  file: File,
): Promise<MotorcycleAsset> {
  const formData = new FormData();
  formData.append("photo", file);
  return apiJson<MotorcycleAsset>(`/api/v1/motorcycles/${id}/photos`, {
    method: "POST",
    body: formData,
  });
}

export function deleteMotorcyclePhoto(
  id: string,
  assetId: string,
): Promise<void> {
  return apiJson<void>(`/api/v1/motorcycles/${id}/photos/${assetId}`, {
    method: "DELETE",
  });
}

export function requestMotorcycleRender(
  id: string,
  force = false,
): Promise<RenderResponse> {
  return apiJson<RenderResponse>(`/api/v1/motorcycles/${id}/render`, {
    method: "POST",
    body: JSON.stringify({ force }),
  });
}
