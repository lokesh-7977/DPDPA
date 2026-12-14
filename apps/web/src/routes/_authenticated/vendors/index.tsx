import { createFileRoute } from "@tanstack/react-router";
import { NoOrganization, PageHeader } from "../../../components/shared/index.tsx";
import { VendorTable } from "../../../features/records/components/vendors.tsx";
import { vendorListQueryOptions } from "../../../queries/records/index.ts";

export const Route = createFileRoute("/_authenticated/vendors/")({
  loader: async ({ context }) => {
    if (context.orgId) await context.queryClient.ensureQueryData(vendorListQueryOptions(context.orgId));
  },
  head: () => ({ meta: [{ title: "Vendors · DPDPA" }] }),
  component: VendorsPage,
});

function VendorsPage() {
  const orgId = Route.useRouteContext({ select: (c) => c.orgId });
  if (!orgId) return <NoOrganization />;
  return (
    <>
      <PageHeader
        title="Processors"
        description="Data Processors and sub-processors: DPDPA due-diligence questionnaire, yearly review and contracts (s.8(2), r.6)."
      />
      <VendorTable orgId={orgId} />
    </>
  );
}
