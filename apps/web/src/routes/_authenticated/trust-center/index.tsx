import { createFileRoute } from "@tanstack/react-router";
import { NoOrganization, PageHeader } from "../../../components/shared/index.tsx";
import { TrustCenterAdmin } from "../../../features/sharing/components/trust-center.tsx";
import { trustCenterQueryOptions } from "../../../queries/sharing/index.ts";

export const Route = createFileRoute("/_authenticated/trust-center/")({
  loader: async ({ context }) => {
    if (context.orgId) await context.queryClient.ensureQueryData(trustCenterQueryOptions(context.orgId));
  },
  head: () => ({ meta: [{ title: "Trust center · DPDPA" }] }),
  component: TrustCenterPage,
});

function TrustCenterPage() {
  const orgId = Route.useRouteContext({ select: (c) => c.orgId });
  if (!orgId) return <NoOrganization />;
  return (
    <>
      <PageHeader
        title="Trust center"
        description="A public page for customers: contacts, readiness, processors and approved policies, from a frozen snapshot."
      />
      <TrustCenterAdmin orgId={orgId} />
    </>
  );
}
