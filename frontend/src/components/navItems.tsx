import type { ReactNode } from "react";
import { Bell, Bike, Home, Wrench } from "lucide-react";

export interface NavItem {
  to: string;
  label: string;
  icon: ReactNode;
}

export const NAV_ITEMS: NavItem[] = [
  {
    to: "/",
    label: "Inicio",
    icon: <Home className="h-5 w-5 shrink-0" />,
  },
  {
    to: "/garage",
    label: "Garaje",
    icon: <Bike className="h-5 w-5 shrink-0" />,
  },
  {
    to: "/alerts",
    label: "Alertas",
    icon: <Bell className="h-5 w-5 shrink-0" />,
  },
  {
    to: "/assistant",
    label: "Asistente",
    icon: <Wrench className="h-5 w-5 shrink-0" />,
  },
];
