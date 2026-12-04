import type { User } from "../types/auth";
import { UserAvatar } from "./UserAvatar";
import { NAV_ITEMS, type NavTab } from "./navItems";

interface SidebarNavProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  user: User;
  onLogout: () => void;
}

export function SidebarNav({
  activeTab,
  onSelectTab,
  user,
  onLogout,
}: SidebarNavProps) {
  return (
    <aside
      aria-label="Navegación de escritorio"
      className="hidden border-r border-slate-200 bg-white md:fixed md:inset-y-0 md:left-0 md:z-20 md:flex md:w-64 md:flex-col"
    >
      <div className="border-b border-slate-200 px-6 py-5">
        <p className="text-lg font-bold tracking-tight text-slate-900">
          Moto Garage
        </p>
        <p className="mt-0.5 text-xs text-slate-500">Tu taller en orden</p>
      </div>

      <nav className="flex-1 space-y-1 px-3 py-4">
        {NAV_ITEMS.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm transition-colors ${
                isActive
                  ? "bg-sky-50 font-semibold text-sky-700"
                  : "font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="border-t border-slate-200 p-4">
        <div className="flex items-center gap-3">
          <UserAvatar user={user} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-slate-900">
              {user.full_name}
            </p>
            <p className="truncate text-xs text-slate-500">{user.email}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={onLogout}
          className="mt-3 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100"
        >
          Cerrar sesión
        </button>
      </div>
    </aside>
  );
}
