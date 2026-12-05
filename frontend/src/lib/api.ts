import type {
  AuthResponse,
  LoginInput,
  RegisterInput,
  User,
} from "../types/auth";

export interface HealthStatus {
  status: "ok" | "degraded";
  api: "ok";
  database: "connected" | "disconnected";
  pgvector: "enabled" | "available_not_enabled" | "unavailable";
  pgvector_version: string | null;
  detail: string;
}

export class ApiError extends Error {
  readonly status: number | null;

  constructor(message: string, status: number | null) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }

  get isAuthError(): boolean {
    return this.status === 401 || this.status === 403;
  }

  get isTemporaryError(): boolean {
    return (
      this.status === null ||
      this.status === 429 ||
      (this.status !== null && this.status >= 500)
    );
  }
}

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL?.trim() || "http://localhost:8000";

let memoryAccessToken: string | null = null;
let inFlightRefresh: Promise<AuthResponse> | null = null;
let onTokenRefreshed: ((auth: AuthResponse) => void) | null = null;
let onSessionExpired: (() => void) | null = null;

export function setMemoryAccessToken(token: string | null): void {
  memoryAccessToken = token;
}

export function registerSessionHandlers(handlers: {
  onRefreshed: (auth: AuthResponse) => void;
  onExpired: () => void;
}): void {
  onTokenRefreshed = handlers.onRefreshed;
  onSessionExpired = handlers.onExpired;
}

async function safeFetch(url: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(url, init);
  } catch {
    throw new ApiError(
      "No se pudo conectar con el servidor. Comprueba tu conexión e inténtalo de nuevo.",
      null,
    );
  }
}

async function extractErrorMessage(response: Response): Promise<string> {
  try {
    const data = (await response.json()) as {
      detail?: string | Array<{ msg?: string }>;
    };
    if (typeof data.detail === "string" && data.detail.trim()) {
      return data.detail;
    }
    if (Array.isArray(data.detail) && data.detail.length > 0) {
      const firstMsg = data.detail[0]?.msg;
      if (firstMsg) {
        return firstMsg.replace(/^Value error,\s*/i, "");
      }
    }
  } catch {
    // Respuesta sin JSON válido.
  }

  if (response.status === 429) {
    return "Demasiados intentos en poco tiempo. Espera un minuto y vuelve a intentarlo.";
  }
  if (response.status >= 500) {
    return "El servidor no está disponible temporalmente. Inténtalo de nuevo en unos segundos.";
  }
  return `Error del servidor (${response.status}).`;
}

export async function refreshApi(): Promise<AuthResponse> {
  // Evita peticiones paralelas cuando React StrictMode monta dos veces o coinciden 401.
  if (inFlightRefresh) {
    return inFlightRefresh;
  }

  inFlightRefresh = (async () => {
    const response = await safeFetch(`${API_BASE_URL}/api/v1/auth/refresh`, {
      method: "POST",
      credentials: "include",
      headers: {
        Accept: "application/json",
        "X-Requested-With": "XMLHttpRequest",
      },
    });

    if (!response.ok) {
      const message = await extractErrorMessage(response);
      if (response.status === 401 || response.status === 403) {
        memoryAccessToken = null;
      }
      throw new ApiError(message, response.status);
    }

    const auth = (await response.json()) as AuthResponse;
    memoryAccessToken = auth.access_token;
    return auth;
  })();

  try {
    return await inFlightRefresh;
  } finally {
    inFlightRefresh = null;
  }
}

export async function apiFetch(
  path: string,
  init: RequestInit = {},
  retryOnUnauthorized = true,
): Promise<Response> {
  const headers = new Headers(init.headers);
  if (!headers.has("Accept")) {
    headers.set("Accept", "application/json");
  }
  if (memoryAccessToken) {
    headers.set("Authorization", `Bearer ${memoryAccessToken}`);
  }

  const response = await safeFetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers,
    credentials: init.credentials ?? "include",
  });

  if (response.status === 401 && retryOnUnauthorized) {
    try {
      const refreshed = await refreshApi();
      onTokenRefreshed?.(refreshed);
      const retryHeaders = new Headers(init.headers);
      if (!retryHeaders.has("Accept")) {
        retryHeaders.set("Accept", "application/json");
      }
      retryHeaders.set("Authorization", `Bearer ${refreshed.access_token}`);
      return await safeFetch(`${API_BASE_URL}${path}`, {
        ...init,
        headers: retryHeaders,
        credentials: init.credentials ?? "include",
      });
    } catch (err) {
      if (err instanceof ApiError && err.isAuthError) {
        onSessionExpired?.();
      }
      return response;
    }
  }

  return response;
}

export async function apiJson<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const headers = new Headers(init.headers);
  if (
    init.body !== undefined &&
    !(init.body instanceof FormData) &&
    !headers.has("Content-Type")
  ) {
    headers.set("Content-Type", "application/json");
  }

  const response = await apiFetch(path, { ...init, headers });
  if (!response.ok) {
    throw new ApiError(await extractErrorMessage(response), response.status);
  }
  if (response.status === 204) {
    return undefined as T;
  }
  return (await response.json()) as T;
}

export async function registerApi(payload: RegisterInput): Promise<AuthResponse> {
  const response = await safeFetch(`${API_BASE_URL}/api/v1/auth/register`, {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new ApiError(await extractErrorMessage(response), response.status);
  }

  return (await response.json()) as AuthResponse;
}

export async function loginApi(payload: LoginInput): Promise<AuthResponse> {
  const response = await safeFetch(`${API_BASE_URL}/api/v1/auth/login`, {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new ApiError(await extractErrorMessage(response), response.status);
  }

  return (await response.json()) as AuthResponse;
}

export async function googleLoginApi(credential: string): Promise<AuthResponse> {
  const response = await safeFetch(`${API_BASE_URL}/api/v1/auth/google`, {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({ credential }),
  });

  if (!response.ok) {
    throw new ApiError(await extractErrorMessage(response), response.status);
  }

  return (await response.json()) as AuthResponse;
}

export async function logoutApi(): Promise<void> {
  await safeFetch(`${API_BASE_URL}/api/v1/auth/logout`, {
    method: "POST",
    credentials: "include",
    headers: {
      "X-Requested-With": "XMLHttpRequest",
    },
  });
}

export async function fetchMeApi(): Promise<User> {
  const response = await apiFetch("/api/v1/auth/me", { method: "GET" });
  if (!response.ok) {
    throw new ApiError(await extractErrorMessage(response), response.status);
  }
  return (await response.json()) as User;
}

export async function fetchHealthStatus(): Promise<HealthStatus> {
  const response = await safeFetch(`${API_BASE_URL}/api/v1/health`, {
    method: "GET",
    headers: {
      Accept: "application/json",
    },
  });

  if (!response.ok) {
    throw new ApiError(
      `El servidor devolvió un error (${response.status}).`,
      response.status,
    );
  }

  return (await response.json()) as HealthStatus;
}
