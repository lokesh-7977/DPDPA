import { createFileRoute } from "@tanstack/react-router";
import { NoOrganization, PageHeader } from "../../../components/shared/index.tsx";
import { RecordTransferButton, TransferTable, TransferWatchlist } from "../../../features/records/components/transfers.tsx";
import { PagingSearch } from "../../../lib/paging.ts";
import { transferListQueryOptions } from "../../../queries/records/index.ts";
import { activitiesQueryOptions, registersQueryOptions } from "../../../queries/ropa/index.ts";

export const Route = createFileRoute("/_authenticated/transfers/")({
  validateSearch: PagingSearch,
  loaderDeps: ({ search }) => search,
  loader: async ({ context, deps }) => {
    if (!context.orgId) return;
    await Promise.all([
      context.queryClient.ensureQueryData(transferListQueryOptions(context.orgId, deps)),
      context.queryClient.ensureQueryData(registersQueryOptions(context.orgId)),
      context.queryClient.ensureQueryData(activitiesQueryOptions(context.orgId)),
    ]);
  },
  head: () => ({ meta: [{ title: "Transfers · DPDPA" }] }),
  component: TransfersPage,
});

function TransfersPage() {
  const orgId = Route.useRouteContext({ select: (c) => c.orgId });
  const paging = Route.useSearch();
  if (!orgId) return <NoOrganization />;
  return (
    <>
      <PageHeader
        title="Transfers abroad"
        description="Personal data sent outside India (s.16, r.15): recipient, data, purpose and safeguards."
        actions={<RecordTransferButton orgId={orgId} />}
      />
      <div className="flex flex-col gap-5">
        <TransferWatchlist orgId={orgId} paging={paging} />
        <TransferTable orgId={orgId} paging={paging} />
      </div>
    </>
  );
}
