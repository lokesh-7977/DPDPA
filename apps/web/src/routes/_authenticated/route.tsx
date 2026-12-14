import { createFileRoute, Outlet } from "@tanstack/react-router";
import { AppShell } from "../../components/layouts/app-shell.tsx";
import { requireSession } from "../../integrations/auth/index.ts";

/**
 * Signed-in area. The guard runs before any child loader and passes `orgId` down through route
 * context, so children load org data in parallel without re-reading the session.
 * (Navigation UX only: server functions enforce auth themselves.)
 */
export const Route = createFileRoute("/_authenticated")({
  beforeLoad: async ({ context, location }) => {
    const session = await requireSession(context.queryClient, location.href);
    return { orgId: session.activeOrgId };
  },
  component: AuthenticatedLayout,
});

function AuthenticatedLayout() {
  return (
    <AppShell>
      <Outlet />
    </AppShell>
  );
}
