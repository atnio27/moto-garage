export interface HealthStatus {
  status: "ok" | "degraded";
  api: "ok";
  database: "connected" | "disconnected";
  pgvector: "enabled" | "available_not_enabled" | "unavailable";
  pgvector_version: string | null;
  detail: string;
}

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL?.trim() || "http://localhost:8000";

export async function fetchHealthStatus(): Promise<HealthStatus> {
  const response = await fetch(`${API_BASE_URL}/api/v1/health`, {
    method: "GET",
    headers: {
      Accept: "application/json",
    },
  });

  if (!response.ok) {
    throw new Error(`El servidor devolvio un error (${response.status}).`);
  }

  return (await response.json()) as HealthStatus;
}
