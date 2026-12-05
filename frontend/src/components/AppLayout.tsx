import { Outlet } from "react-router-dom";

import { useAuth } from "../context/AuthContext";
import { BottomNav } from "./BottomNav";
import { SidebarNav } from "./SidebarNav";
import { UserAvatar } from "./UserAvatar";

export function AppLayout() {
  const { user, logout } = useAuth();

  if (!user) {
    return null;
  }

  const handleLogout = () => {
    void logout();
  };

  return (
    <div className="min-h-dvh bg-slate-50 pb-24 text-slate-900 md:pb-10 md:pl-64">
      <SidebarNav user={user} onLogout={handleLogout} />

      <div className="mx-auto max-w-6xl px-4 pt-5 sm:px-6 md:px-8 md:pt-8">
        <div className="mb-4 flex items-center justify-between gap-3 md:hidden">
          <div className="flex min-w-0 items-center gap-2.5">
            <UserAvatar user={user} size="sm" />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-slate-900">
                {user.full_name}
              </p>
              <p className="truncate text-xs text-slate-500">{user.email}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="shrink-0 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-xs"
          >
            Salir
          </button>
        </div>

        <main>
          <Outlet />
        </main>
      </div>

      <BottomNav />
    </div>
  );
}
