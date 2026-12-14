import type { ReactNode } from "react";
import { appConfig } from "../../config/app.config.ts";
import { SignOutButton } from "../../features/auth/components/sign-out-button.tsx";
import { OrgSwitcher } from "../../features/settings/components/org-switcher.tsx";
import { cn } from "../../lib/utils/cn.ts";
import { useSidebarOpen, useUiActions } from "../../stores/ui.store.ts";
import { MainNav } from "../navigation/main-nav.tsx";
import { Button } from "../ui/index.ts";

/** Signed-in layout: sidebar (drawer below lg, CSS-only breakpoint) + header + main. */
export function AppShell({ children }: { children: ReactNode }) {
  const open = useSidebarOpen();
  const { toggleSidebar, closeSidebar } = useUiActions();
  return (
    <div className="min-h-dvh bg-background lg:grid lg:grid-cols-[15rem_1fr]">
      <aside
        id="sidebar"
        className={cn(
          "fixed inset-y-0 left-0 z-40 w-60 border-r border-border bg-surface p-4 transition-transform",
          "lg:static lg:translate-x-0",
          open ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <p className="mb-6 px-3 text-sm font-semibold">{appConfig.shortName}</p>
        <MainNav />
      </aside>
      {open ? (
        <button
          type="button"
          aria-label="Close menu"
          className="fixed inset-0 z-30 bg-black/40 lg:hidden"
          onClick={closeSidebar}
        />
      ) : null}
      <div className="flex min-w-0 flex-col">
        <header className="flex h-14 items-center gap-3 border-b border-border bg-surface px-4">
          <Button
            variant="ghost"
            size="sm"
            isIconOnly
            className="lg:hidden"
            aria-label="Open menu"
            aria-controls="sidebar"
            aria-expanded={open}
            onPress={toggleSidebar}
          >
            <span aria-hidden="true">☰</span>
          </Button>
          <div className="min-w-0 max-w-64 flex-1">
            <OrgSwitcher />
          </div>
          <div className="ml-auto">
            <SignOutButton />
          </div>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}
