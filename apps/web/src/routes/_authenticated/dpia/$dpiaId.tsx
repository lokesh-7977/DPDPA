import { createFileRoute, Link } from "@tanstack/react-router";
import { NoOrganization } from "../../../components/shared/index.tsx";
import { linkClass } from "../../../components/ui/index.ts";
import { DpiaView } from "../../../features/risks/components/dpia.tsx";
import { dpiaQueryOptions } from "../../../queries/risks/index.ts";
import { activitiesQueryOptions } from "../../../queries/ropa/index.ts";

export const Route = createFileRoute("/_authenticated/dpia/$dpiaId")({
  loader: async ({ context, params }) => {
    if (!context.orgId) return;
    await Promise.all([
      context.queryClient.ensureQueryData(dpiaQueryOptions(context.orgId, params.dpiaId)),
      context.queryClient.ensureQueryData(activitiesQueryOptions(context.orgId)),
    ]);
  },
  head: () => ({ meta: [{ title: "DPIA · DPDPA" }] }),
  component: DpiaPage,
  notFoundComponent: () => (
    <div className="p-6 text-sm">
      DPIA not found.{" "}
      <Link to="/dpia" className={linkClass}>
        Back to DPIAs
      </Link>
    </div>
  ),
});

function DpiaPage() {
  const { dpiaId } = Route.useParams();
  const orgId = Route.useRouteContext({ select: (c) => c.orgId });
  if (!orgId) return <NoOrganization />;
  return (
    <>
      <Link to="/dpia" className={`${linkClass} mb-3 inline-block text-sm`}>
        ← DPIAs
      </Link>
      <DpiaView orgId={orgId} dpiaId={dpiaId} />
    </>
  );
}
