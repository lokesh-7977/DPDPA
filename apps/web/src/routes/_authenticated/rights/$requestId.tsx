import { createFileRoute, Link } from "@tanstack/react-router";
import { NoOrganization } from "../../../components/shared/index.tsx";
import { linkClass } from "../../../components/ui/index.ts";
import { RightsDetailView } from "../../../features/rights/components/rights-detail.tsx";
import { rightsQueryOptions } from "../../../queries/rights/index.ts";

export const Route = createFileRoute("/_authenticated/rights/$requestId")({
  loader: async ({ context, params }) => {
    if (context.orgId) await context.queryClient.ensureQueryData(rightsQueryOptions(context.orgId, params.requestId));
  },
  head: () => ({ meta: [{ title: "Rights request · DPDPA" }] }),
  component: RightsRequestPage,
  notFoundComponent: () => (
    <div className="p-6 text-sm">
      Request not found in this organization.{" "}
      <Link to="/rights" className={linkClass}>
        Back to requests
      </Link>
    </div>
  ),
});

function RightsRequestPage() {
  const { requestId } = Route.useParams();
  const orgId = Route.useRouteContext({ select: (c) => c.orgId });
  if (!orgId) return <NoOrganization />;
  return (
    <>
      <Link to="/rights" className={`${linkClass} mb-3 inline-block text-sm`}>
        ← Rights requests
      </Link>
      <RightsDetailView orgId={orgId} requestId={requestId} />
    </>
  );
}
