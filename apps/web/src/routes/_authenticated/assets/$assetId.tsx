import { createFileRoute, Link } from "@tanstack/react-router";
import { NoOrganization } from "../../../components/shared/index.tsx";
import { linkClass } from "../../../components/ui/index.ts";
import { AssetView } from "../../../features/integrations/components/assets.tsx";
import { assetDataMapQueryOptions } from "../../../queries/integrations/index.ts";

export const Route = createFileRoute("/_authenticated/assets/$assetId")({
  loader: async ({ context, params }) => {
    if (context.orgId) await context.queryClient.ensureQueryData(assetDataMapQueryOptions(context.orgId, params.assetId));
  },
  head: () => ({ meta: [{ title: "Repository · DPDPA" }] }),
  component: AssetPage,
  notFoundComponent: () => (
    <div className="p-6 text-sm">
      Repository not found.{" "}
      <Link to="/assets" className={linkClass}>
        Back to repositories
      </Link>
    </div>
  ),
});

function AssetPage() {
  const { assetId } = Route.useParams();
  const orgId = Route.useRouteContext({ select: (c) => c.orgId });
  if (!orgId) return <NoOrganization />;
  return (
    <>
      <Link to="/assets" className={`${linkClass} mb-3 inline-block text-sm`}>
        ← Code repositories
      </Link>
      <AssetView orgId={orgId} assetId={assetId} />
    </>
  );
}
