import { createFileRoute, Link } from "@tanstack/react-router";
import { NoOrganization, PageHeader } from "../../../components/shared/index.tsx";
import { buttonVariants } from "../../../components/ui/index.ts";
import { CreateRiskButton, RiskFilters, RiskHeatmap, RiskTable } from "../../../features/risks/components/risks.tsx";
import { RiskListSearch } from "../../../features/risks/schemas.ts";
import { riskListQueryOptions } from "../../../queries/risks/index.ts";
import { usersQueryOptions } from "../../../queries/users/options.ts";

export const Route = createFileRoute("/_authenticated/risks/")({
  validateSearch: RiskListSearch,
  loaderDeps: ({ search }) => search,
  loader: async ({ context, deps }) => {
    if (!context.orgId) return;
    await Promise.all([
      context.queryClient.ensureQueryData(riskListQueryOptions(context.orgId, deps)),
      context.queryClient.ensureQueryData(usersQueryOptions(context.orgId)),
    ]);
  },
  head: () => ({ meta: [{ title: "Risks · DPDPA" }] }),
  component: RisksPage,
});

function RisksPage() {
  const orgId = Route.useRouteContext({ select: (c) => c.orgId });
  const search = Route.useSearch();
  if (!orgId) return <NoOrganization />;
  return (
    <>
      <PageHeader
        title="Risk register"
        description="Privacy and security risks, scored before and after controls, with owners, treatment and reviews."
        actions={
          <div className="flex flex-wrap gap-2">
            <Link to="/dpia" className={buttonVariants({ variant: "outline", size: "sm" })}>
              DPIAs
            </Link>
            <CreateRiskButton orgId={orgId} />
          </div>
        }
      />
      <div className="flex flex-col gap-5">
        <RiskHeatmap orgId={orgId} search={search} />
        <RiskFilters search={search} />
        <RiskTable orgId={orgId} search={search} />
      </div>
    </>
  );
}
