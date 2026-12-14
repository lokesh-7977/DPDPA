import { createFileRoute } from "@tanstack/react-router";
import { NoOrganization, PageHeader } from "../../../components/shared/index.tsx";
import { CreatePurposeButton, PurposeTable } from "../../../features/consent/components/purposes.tsx";
import { purposesQueryOptions } from "../../../queries/consent/index.ts";

export const Route = createFileRoute("/_authenticated/purposes/")({
  loader: async ({ context }) => {
    if (context.orgId) await context.queryClient.ensureQueryData(purposesQueryOptions(context.orgId));
  },
  head: () => ({ meta: [{ title: "Purposes · DPDPA" }] }),
  component: PurposesPage,
});

function PurposesPage() {
  const orgId = Route.useRouteContext({ select: (c) => c.orgId });
  if (!orgId) return <NoOrganization />;
  return (
    <>
      <PageHeader
        title="Purposes"
        description="Every consent is for a specified purpose and its itemised personal data (DPDPA s.5, s.6)."
        actions={<CreatePurposeButton orgId={orgId} />}
      />
      <PurposeTable orgId={orgId} />
    </>
  );
}
