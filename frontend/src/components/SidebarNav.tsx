import { NAV_ITEMS, type NavTab } from "./navItems";

interface SidebarNavProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
}

export function SidebarNav({ activeTab, onSelectTab }: SidebarNavProps) {
  return (
    <aside
      aria-label="Navegacion de escritorio"
      className="hidden border-r border-slate-200 bg-white md:fixed md:inset-y-0 md:left-0 md:z-20 md:flex md:w-64 md:flex-col"
    >
      <div className="border-b border-slate-200 px-6 py-5">
        <p className="text-lg font-bold tracking-tight text-slate-900">
          Moto Garage
        </p>
        <p className="mt-0.5 text-xs text-slate-500">Garaje digital</p>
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

      <div className="border-t border-slate-200 px-6 py-4">
        <p className="text-xs font-medium text-slate-500">Fase 0 - Cimientos</p>
      </div>
    </aside>
  );
}
