import { Link, useRouterState } from "@tanstack/react-router";
import {
  BarChart3,
  Brain,
  ClipboardList,
  LayoutDashboard,
  Sparkles,
  Wind,
  X,
} from "lucide-react";

import { cn } from "@/lib/utils";

const NAV = [
  { to: "/", label: "Data Overview", icon: LayoutDashboard },
  { to: "/visualizations", label: "Visualizations", icon: BarChart3 },
  { to: "/machine-learning", label: "Machine Learning", icon: Brain },
  { to: "/predictions", label: "Predictions", icon: Sparkles },
  { to: "/analysis", label: "Data Analysis", icon: ClipboardList },
] as const;

export function AppSidebar({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  return (
    <>
      {open ? (
        <div
          className="fixed inset-0 z-30 bg-foreground/40 backdrop-blur-sm lg:hidden"
          onClick={onClose}
          aria-hidden
        />
      ) : null}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex w-72 flex-col bg-sidebar text-sidebar-foreground transition-transform duration-300 lg:translate-x-0",
          open ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="flex items-center justify-between gap-3 px-6 py-6">
          <div className="flex items-center gap-3">
            <span className="flex size-11 items-center justify-center rounded-2xl bg-sidebar-primary text-sidebar-primary-foreground">
              <Wind className="size-6" />
            </span>
            <div>
              <p className="font-display text-base font-bold leading-tight">AirSense</p>
              <p className="text-xs text-sidebar-foreground/70">Analytics Dashboard</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-sidebar-foreground/70 hover:bg-sidebar-accent lg:hidden"
            aria-label="Close navigation"
          >
            <X className="size-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 px-4">
          <p className="px-3 pb-2 pt-2 text-xs font-semibold uppercase tracking-wider text-sidebar-foreground/50">
            Navigation
          </p>
          {NAV.map((item) => {
            const active = pathname === item.to;
            return (
              <Link
                key={item.to}
                to={item.to}
                onClick={onClose}
                className={cn(
                  "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                  active
                    ? "bg-sidebar-primary text-sidebar-primary-foreground shadow-soft"
                    : "text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                )}
              >
                <item.icon className="size-[1.15rem]" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="m-4 rounded-2xl bg-sidebar-accent/60 p-4">
          <p className="text-sm font-semibold text-sidebar-accent-foreground">Features</p>
          <ul className="mt-2 space-y-1.5 text-xs text-sidebar-foreground/75">
            <li>• Interactive charts</li>
            <li>• In-browser ML models</li>
            <li>• AQI predictions &amp; alerts</li>
            <li>• Data quality insights</li>
          </ul>
        </div>
      </aside>
    </>
  );
}
