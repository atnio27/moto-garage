import { Navigate, Outlet } from "react-router-dom";

import { useAuth } from "../context/AuthContext";

function SessionLoader() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-slate-50 px-4">
      <div className="rounded-2xl border border-slate-200 bg-white px-6 py-4 text-sm font-medium text-slate-600 shadow-xs">
        Comprobando tu sesión...
      </div>
    </div>
  );
}

function RestoreErrorNotice({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-slate-50 px-4">
      <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 text-center shadow-xs sm:p-8">
        <h1 className="text-lg font-semibold text-slate-900">
          No se pudo comprobar tu sesión
        </h1>
        <p className="mt-2 text-sm text-slate-600">{message}</p>
        <button
          type="button"
          onClick={onRetry}
          className="mt-5 w-full rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 active:scale-[0.99]"
        >
          Reintentar
        </button>
      </div>
    </div>
  );
}

export function ProtectedRoute() {
  const { isAuthenticated, isInitializing, restoreError, retryRestoreSession } =
    useAuth();

  if (isInitializing) {
    return <SessionLoader />;
  }

  if (restoreError) {
    return (
      <RestoreErrorNotice
        message={restoreError}
        onRetry={() => void retryRestoreSession()}
      />
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={null} />;
  }

  return <Outlet />;
}

export function PublicOnlyRoute() {
  const { isAuthenticated, isInitializing, restoreError, retryRestoreSession } =
    useAuth();

  if (isInitializing) {
    return <SessionLoader />;
  }

  if (restoreError) {
    return (
      <RestoreErrorNotice
        message={restoreError}
        onRetry={() => void retryRestoreSession()}
      />
    );
  }

  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  return <Outlet />;
}
