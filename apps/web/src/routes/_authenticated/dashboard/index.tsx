import { createFileRoute } from "@tanstack/react-router";
import { NoOrganization, PageHeader } from "../../../components/shared/index.tsx";
import { DashboardOverview } from "../../../features/dashboard/components/dashboard-overview.tsx";
import { dashboardOverviewQueryOptions } from "../../../queries/dashboard/options.ts";

export const Route = createFileRoute("/_authenticated/dashboard/")({
  // In the cache before render (SSR and client navigation): no spinner, no fetch waterfall.
  loader: async ({ context }) => {
    if (context.orgId) {
      await context.queryClient.ensureQueryData(dashboardOverviewQueryOptions(context.orgId));
    }
  },
  head: () => ({ meta: [{ title: "Dashboard · DPDPA" }] }),
  component: DashboardPage,
});

function DashboardPage() {
  const orgId = Route.useRouteContext({ select: (c) => c.orgId });
  return (
    <>
      <PageHeader title="Dashboard" description="Deadlines and DPDPA compliance posture" />
      {orgId ? <DashboardOverview orgId={orgId} /> : <NoOrganization />}
    </>
  );
}
