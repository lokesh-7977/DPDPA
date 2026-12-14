import { createFileRoute, Link } from "@tanstack/react-router";
import { NoOrganization, PageHeader } from "../../../components/shared/index.tsx";
import { linkClass } from "../../../components/ui/index.ts";
import { BacklogList } from "../../../features/controls/components/backlog-list.tsx";
import { backlogQueryOptions } from "../../../queries/controls/index.ts";

export const Route = createFileRoute("/_authenticated/controls/backlog")({
  loader: async ({ context }) => {
    if (context.orgId) await context.queryClient.ensureQueryData(backlogQueryOptions(context.orgId));
  },
  head: () => ({ meta: [{ title: "Evidence backlog · DPDPA" }] }),
  component: BacklogPage,
});

function BacklogPage() {
  const orgId = Route.useRouteContext({ select: (c) => c.orgId });
  if (!orgId) return <NoOrganization />;
  return (
    <>
      <Link to="/controls" className={`${linkClass} mb-3 inline-block text-sm`}>
        ← Controls
      </Link>
      <PageHeader title="Evidence backlog" description="Applicable controls not met yet, worst first." />
      <BacklogList orgId={orgId} />
    </>
  );
}
