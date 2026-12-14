import { createFileRoute, Link } from "@tanstack/react-router";
import { NoOrganization, PageHeader } from "../../../components/shared/index.tsx";
import { buttonVariants } from "../../../components/ui/index.ts";
import { useCan } from "../../../features/auth/hooks/use-can.ts";
import { RightsFilters, RightsTable } from "../../../features/rights/components/rights-list.tsx";
import { RightsListSearch } from "../../../features/rights/schemas/index.ts";
import { rightsListQueryOptions } from "../../../queries/rights/index.ts";

export const Route = createFileRoute("/_authenticated/rights/")({
  validateSearch: RightsListSearch,
  loaderDeps: ({ search }) => search,
  loader: async ({ context, deps }) => {
    if (context.orgId) await context.queryClient.ensureQueryData(rightsListQueryOptions(context.orgId, deps));
  },
  head: () => ({ meta: [{ title: "Rights requests · DPDPA" }] }),
  component: RightsPage,
});

function RightsPage() {
  const orgId = Route.useRouteContext({ select: (c) => c.orgId });
  const search = Route.useSearch();
  const canWrite = useCan("data.write");
  if (!orgId) return <NoOrganization />;
  return (
    <>
      <PageHeader
        title="Rights requests"
        description="Data Principal requests (DPDPA s.11–14). The clock starts when the requester confirms their email."
        actions={
          canWrite ? (
            <Link to="/rights/new" className={buttonVariants({ variant: "primary", size: "sm" })}>
              Record a request
            </Link>
          ) : null
        }
      />
      <div className="flex flex-col gap-4">
        <RightsFilters search={search} />
        <RightsTable orgId={orgId} search={search} />
      </div>
    </>
  );
}
