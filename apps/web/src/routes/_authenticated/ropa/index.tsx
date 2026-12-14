import { createFileRoute, Link } from "@tanstack/react-router";
import { z } from "zod";
import { NoOrganization, PageHeader } from "../../../components/shared/index.tsx";
import { buttonVariants } from "../../../components/ui/index.ts";
import { ActivityTable, CreateActivityButton, RopaExport } from "../../../features/ropa/components/ropa.tsx";
import { ACTIVITY_STATUSES } from "../../../features/ropa/utils/ropa.ts";
import { activitiesQueryOptions } from "../../../queries/ropa/index.ts";

export const Route = createFileRoute("/_authenticated/ropa/")({
  validateSearch: z.object({ status: z.enum(ACTIVITY_STATUSES).optional().catch(undefined) }),
  loaderDeps: ({ search }) => search,
  loader: async ({ context, deps }) => {
    if (context.orgId) await context.queryClient.ensureQueryData(activitiesQueryOptions(context.orgId, deps.status));
  },
  head: () => ({ meta: [{ title: "ROPA · DPDPA" }] }),
  component: RopaPage,
});

function RopaPage() {
  const orgId = Route.useRouteContext({ select: (c) => c.orgId });
  const { status } = Route.useSearch();
  if (!orgId) return <NoOrganization />;
  return (
    <>
      <PageHeader
        title="Records of processing"
        description="What you process, why, on what basis, with whom and for how long. Reviewed and versioned."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <RopaExport orgId={orgId} />
            <Link to="/ropa/registers" className={buttonVariants({ variant: "outline", size: "sm" })}>
              Registers
            </Link>
            <Link to="/ropa/suggestions" className={buttonVariants({ variant: "outline", size: "sm" })}>
              Suggestions
            </Link>
            <CreateActivityButton orgId={orgId} />
          </div>
        }
      />
      <ActivityTable orgId={orgId} status={status} />
    </>
  );
}
