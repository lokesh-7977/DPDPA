import { createFileRoute } from "@tanstack/react-router";
import { NoOrganization, PageHeader } from "../../../components/shared/index.tsx";
import { AddDomainButton, DomainTable } from "../../../features/websites/components/websites.tsx";
import { websitesQueryOptions } from "../../../queries/websites/index.ts";

export const Route = createFileRoute("/_authenticated/websites/")({
  loader: async ({ context }) => {
    if (context.orgId) await context.queryClient.ensureQueryData(websitesQueryOptions(context.orgId));
  },
  head: () => ({ meta: [{ title: "Websites · DPDPA" }] }),
  component: WebsitesPage,
});

function WebsitesPage() {
  const orgId = Route.useRouteContext({ select: (c) => c.orgId });
  if (!orgId) return <NoOrganization />;
  return (
    <>
      <PageHeader
        title="Websites"
        description="Your own websites: prove ownership, sign a scan authorization, then crawl for consent, notice and security gaps."
        actions={<AddDomainButton orgId={orgId} />}
      />
      <DomainTable orgId={orgId} />
    </>
  );
}
