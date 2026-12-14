import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "../../../components/shared/index.tsx";
import { RestrictedCountries } from "../../../features/platform/components/platform.tsx";
import { restrictionsQueryOptions } from "../../../queries/platform/index.ts";

export const Route = createFileRoute("/_authenticated/platform/restricted-countries")({
  loader: ({ context }) => context.queryClient.ensureQueryData(restrictionsQueryOptions(context.orgId)),
  head: () => ({ meta: [{ title: "Restricted countries · Platform" }] }),
  component: RestrictedPage,
});

function RestrictedPage() {
  const orgId = Route.useRouteContext({ select: (c) => c.orgId });
  return (
    <>
      <PageHeader
        title="Restricted countries"
        description="Countries the Central Government restricts transfers to (DPDPA s.16(1)). Recording a transfer there is refused."
      />
      <RestrictedCountries orgId={orgId} />
    </>
  );
}
