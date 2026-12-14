import { createFileRoute } from "@tanstack/react-router";
import { NoOrganization, PageHeader } from "../../../components/shared/index.tsx";
import { ConsentsView } from "../../../features/consent/components/consents.tsx";
import { ConsentListSearch } from "../../../features/consent/schemas/index.ts";
import { consentListQueryOptions, purposesQueryOptions } from "../../../queries/consent/index.ts";

export const Route = createFileRoute("/_authenticated/consents/")({
  validateSearch: ConsentListSearch,
  loaderDeps: ({ search }) => search,
  loader: async ({ context, deps }) => {
    if (!context.orgId) return;
    await Promise.all([
      context.queryClient.ensureQueryData(consentListQueryOptions(context.orgId, deps)),
      context.queryClient.ensureQueryData(purposesQueryOptions(context.orgId)),
    ]);
  },
  head: () => ({ meta: [{ title: "Consents · DPDPA" }] }),
  component: ConsentsPage,
});

function ConsentsPage() {
  const orgId = Route.useRouteContext({ select: (c) => c.orgId });
  const search = Route.useSearch();
  if (!orgId) return <NoOrganization />;
  return (
    <>
      <PageHeader title="Consents" description="Consent ledger: grants and withdrawals, tied to the notice version shown." />
      <ConsentsView orgId={orgId} search={search} />
    </>
  );
}
