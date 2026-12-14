import { createFileRoute, Link } from "@tanstack/react-router";
import { NoOrganization } from "../../../components/shared/index.tsx";
import { linkClass } from "../../../components/ui/index.ts";
import { ActivityView } from "../../../features/ropa/components/ropa.tsx";
import { activityQueryOptions, registersQueryOptions } from "../../../queries/ropa/index.ts";

export const Route = createFileRoute("/_authenticated/ropa/$activityId")({
  loader: async ({ context, params }) => {
    if (!context.orgId) return;
    await Promise.all([
      context.queryClient.ensureQueryData(activityQueryOptions(context.orgId, params.activityId)),
      context.queryClient.ensureQueryData(registersQueryOptions(context.orgId)),
    ]);
  },
  head: () => ({ meta: [{ title: "Processing activity · DPDPA" }] }),
  component: ActivityPage,
  notFoundComponent: () => (
    <div className="p-6 text-sm">
      Activity not found.{" "}
      <Link to="/ropa" className={linkClass}>
        Back to ROPA
      </Link>
    </div>
  ),
});

function ActivityPage() {
  const { activityId } = Route.useParams();
  const orgId = Route.useRouteContext({ select: (c) => c.orgId });
  if (!orgId) return <NoOrganization />;
  return (
    <>
      <Link to="/ropa" className={`${linkClass} mb-3 inline-block text-sm`}>
        ← Records of processing
      </Link>
      <ActivityView orgId={orgId} activityId={activityId} />
    </>
  );
}
