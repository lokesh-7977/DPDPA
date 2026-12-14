import { createFileRoute, Link } from "@tanstack/react-router";
import { NoOrganization, PageHeader } from "../../../components/shared/index.tsx";
import { buttonVariants } from "../../../components/ui/index.ts";
import { useCan } from "../../../features/auth/hooks/use-can.ts";
import { BreachFilters } from "../../../features/breaches/components/breach-filters.tsx";
import { BreachTable } from "../../../features/breaches/components/breach-table.tsx";
import { BreachListSearch } from "../../../features/breaches/schemas/index.ts";
import { breachListQueryOptions } from "../../../queries/breaches/index.ts";

export const Route = createFileRoute("/_authenticated/breaches/")({
  validateSearch: BreachListSearch,
  loaderDeps: ({ search }) => search,
  loader: async ({ context, deps }) => {
    if (context.orgId) await context.queryClient.ensureQueryData(breachListQueryOptions(context.orgId, deps));
  },
  head: () => ({ meta: [{ title: "Breaches · DPDPA" }] }),
  component: BreachesPage,
});

function BreachesPage() {
  const orgId = Route.useRouteContext({ select: (c) => c.orgId });
  const search = Route.useSearch();
  const canWrite = useCan("data.write");
  if (!orgId) return <NoOrganization />;
  return (
    <>
      <PageHeader
        title="Breaches"
        description="Personal data breach register (DPDPA s.8(6), r.7). Board report due 72 h after awareness."
        actions={
          canWrite ? (
            <Link to="/breaches/new" className={buttonVariants({ variant: "primary", size: "sm" })}>
              Register breach
            </Link>
          ) : null
        }
      />
      <div className="flex flex-col gap-4">
        <BreachFilters search={search} />
        <BreachTable orgId={orgId} search={search} />
      </div>
    </>
  );
}
