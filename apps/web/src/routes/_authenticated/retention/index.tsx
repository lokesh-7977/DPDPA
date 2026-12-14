import { createFileRoute } from "@tanstack/react-router";
import { NoOrganization, PageHeader } from "../../../components/shared/index.tsx";
import { RetentionView } from "../../../features/consent/components/retention.tsx";
import { RetentionSearch } from "../../../features/consent/schemas/index.ts";
import { retentionQueryOptions } from "../../../queries/consent/index.ts";

export const Route = createFileRoute("/_authenticated/retention/")({
  validateSearch: RetentionSearch,
  loaderDeps: ({ search }) => search,
  loader: async ({ context, deps }) => {
    if (context.orgId) await context.queryClient.ensureQueryData(retentionQueryOptions(context.orgId, deps.days));
  },
  head: () => ({ meta: [{ title: "Retention · DPDPA" }] }),
  component: RetentionPage,
});

function RetentionPage() {
  const orgId = Route.useRouteContext({ select: (c) => c.orgId });
  const { days } = Route.useSearch();
  if (!orgId) return <NoOrganization />;
  return (
    <>
      <PageHeader
        title="Retention"
        description="Erased automatically once purpose served (or 3 years idle for Third Schedule orgs), after a 48 h notice (r.8)."
      />
      <RetentionView orgId={orgId} days={days} />
    </>
  );
}
