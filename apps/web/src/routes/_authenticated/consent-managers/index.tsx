import { createFileRoute } from "@tanstack/react-router";
import { NoOrganization, PageHeader } from "../../../components/shared/index.tsx";
import { ConsentManagersView, RegisterManagerButton } from "../../../features/notices/components/consent-managers.tsx";
import { consentManagersQueryOptions } from "../../../queries/notices/index.ts";

export const Route = createFileRoute("/_authenticated/consent-managers/")({
  loader: async ({ context }) => {
    if (context.orgId) await context.queryClient.ensureQueryData(consentManagersQueryOptions(context.orgId));
  },
  head: () => ({ meta: [{ title: "Consent Managers · DPDPA" }] }),
  component: ManagersPage,
});

function ManagersPage() {
  const orgId = Route.useRouteContext({ select: (c) => c.orgId });
  if (!orgId) return <NoOrganization />;
  return (
    <>
      <PageHeader
        title="Consent Managers"
        description="Board-registered Consent Managers allowed to relay consents (channel consent_manager)."
        actions={<RegisterManagerButton orgId={orgId} />}
      />
      <ConsentManagersView orgId={orgId} />
    </>
  );
}
