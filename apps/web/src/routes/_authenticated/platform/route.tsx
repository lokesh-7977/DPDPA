import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { sessionQueryOptions } from "../../../queries/auth/options.ts";

/** Platform area: super admins only (navigation UX; the API refuses everyone else). */
export const Route = createFileRoute("/_authenticated/platform")({
  beforeLoad: async ({ context }) => {
    const session = await context.queryClient.ensureQueryData(sessionQueryOptions());
    if (!session?.user.isSuperAdmin) throw redirect({ to: "/dashboard" });
  },
  component: Outlet,
});
