import { createFileRoute } from "@tanstack/react-router";
import { NoOrganization, PageHeader } from "../../../components/shared/index.tsx";
import { OrgSettingsForm } from "../../../features/admin/components/admin.tsx";
import { organizationQueryOptions } from "../../../queries/admin/index.ts";

export const Route = createFileRoute("/_authenticated/settings/organization")({
  loader: async ({ context }) => {
    if (context.orgId) await context.queryClient.ensureQueryData(organizationQueryOptions(context.orgId));
  },
  head: () => ({ meta: [{ title: "Organization · DPDPA" }] }),
  component: OrganizationPage,
});

function OrganizationPage() {
  const orgId = Route.useRouteContext({ select: (c) => c.orgId });
  if (!orgId) return <NoOrganization />;
  return (
    <>
      <PageHeader title="Organization" description="Contacts and rules shown to Data Principals and used by deadlines." />
      <OrgSettingsForm orgId={orgId} />
    </>
  );
}
