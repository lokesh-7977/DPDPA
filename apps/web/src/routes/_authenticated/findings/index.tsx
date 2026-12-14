import { createFileRoute } from "@tanstack/react-router";
import { NoOrganization, PageHeader } from "../../../components/shared/index.tsx";
import { FindingsView } from "../../../features/remediation/components/findings.tsx";
import { FindingListSearch } from "../../../features/remediation/schemas/index.ts";
import { findingListQueryOptions } from "../../../queries/remediation/index.ts";

export const Route = createFileRoute("/_authenticated/findings/")({
  validateSearch: FindingListSearch,
  loaderDeps: ({ search }) => search,
  loader: async ({ context, deps }) => {
    if (context.orgId) await context.queryClient.ensureQueryData(findingListQueryOptions(context.orgId, deps));
  },
  head: () => ({ meta: [{ title: "Code findings · DPDPA" }] }),
  component: FindingsPage,
});

function FindingsPage() {
  const orgId = Route.useRouteContext({ select: (c) => c.orgId });
  const search = Route.useSearch();
  if (!orgId) return <NoOrganization />;
  return (
    <>
      <PageHeader
        title="Code findings"
        description="Personal data flows found by HoundDog in your repositories (names only, never values)."
      />
      <FindingsView orgId={orgId} search={search} />
    </>
  );
}
