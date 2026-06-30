import { useState, type ReactNode } from "react";
import { Menu, RefreshCw, Wind } from "lucide-react";

import { AppSidebar } from "./app-sidebar";
import { useData } from "@/lib/data-context";

export function DashboardLayout({ children }: { children: ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { fileName, status, clear } = useData();

  return (
    <div className="min-h-screen w-full bg-background">
      <AppSidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <div className="lg:pl-72">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b bg-background/80 px-4 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg p-2 text-foreground hover:bg-muted lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="size-5" />
            </button>
            <div className="flex items-center gap-2">
              <Wind className="size-5 text-primary lg:hidden" />
              <span className="font-display text-sm font-semibold text-foreground sm:text-base">
                Air Quality Analytics
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {status === "ready" && fileName ? (
              <span className="hidden max-w-[14rem] truncate rounded-full bg-accent/10 px-3 py-1 text-xs font-medium text-accent sm:inline">
                {fileName}
              </span>
            ) : null}
            {status === "ready" ? (
              <button
                onClick={clear}
                className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium text-muted-foreground transition hover:bg-muted"
              >
                <RefreshCw className="size-3.5" />
                New dataset
              </button>
            ) : null}
          </div>
        </header>

        <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">{children}</main>
      </div>
    </div>
  );
}
