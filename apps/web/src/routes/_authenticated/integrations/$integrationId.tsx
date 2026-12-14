import { createFileRoute, Link } from "@tanstack/react-router";
import { NoOrganization } from "../../../components/shared/index.tsx";
import { linkClass } from "../../../components/ui/index.ts";
import { IntegrationView } from "../../../features/integrations/components/integrations.tsx";
import { PagingSearch } from "../../../lib/paging.ts";
import { integrationQueryOptions } from "../../../queries/integrations/index.ts";

export const Route = createFileRoute("/_authenticated/integrations/$integrationId")({
  validateSearch: PagingSearch,
  loaderDeps: ({ search }) => search,
  loader: async ({ context, params, deps }) => {
    if (context.orgId) await context.queryClient.ensureQueryData(integrationQueryOptions(context.orgId, params.integrationId, deps));
  },
  head: () => ({ meta: [{ title: "Integration · DPDPA" }] }),
  component: IntegrationPage,
  notFoundComponent: () => (
    <div className="p-6 text-sm">
      Integration not found.{" "}
      <Link to="/integrations" className={linkClass}>
        Back to integrations
      </Link>
    </div>
  ),
});

function IntegrationPage() {
  const { integrationId } = Route.useParams();
  const paging = Route.useSearch();
  const orgId = Route.useRouteContext({ select: (c) => c.orgId });
  if (!orgId) return <NoOrganization />;
  return (
    <>
      <Link to="/integrations" className={`${linkClass} mb-3 inline-block text-sm`}>
        ← Integrations
      </Link>
      <IntegrationView orgId={orgId} integrationId={integrationId} paging={paging} />
    </>
  );
}
