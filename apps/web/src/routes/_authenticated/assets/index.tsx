import { createFileRoute } from "@tanstack/react-router";
import { NoOrganization, PageHeader } from "../../../components/shared/index.tsx";
import { AddAssetButton, AssetTable } from "../../../features/integrations/components/assets.tsx";
import { assetsQueryOptions } from "../../../queries/integrations/index.ts";

export const Route = createFileRoute("/_authenticated/assets/")({
  loader: async ({ context }) => {
    if (context.orgId) await context.queryClient.ensureQueryData(assetsQueryOptions(context.orgId));
  },
  head: () => ({ meta: [{ title: "Code repositories · DPDPA" }] }),
  component: AssetsPage,
});

function AssetsPage() {
  const orgId = Route.useRouteContext({ select: (c) => c.orgId });
  if (!orgId) return <NoOrganization />;
  return (
    <>
      <PageHeader
        title="Code repositories"
        description="Repositories scanned by HoundDog (from your CI or the GitHub App): personal data in the code and where it flows."
        actions={<AddAssetButton orgId={orgId} />}
      />
      <AssetTable orgId={orgId} />
    </>
  );
}
