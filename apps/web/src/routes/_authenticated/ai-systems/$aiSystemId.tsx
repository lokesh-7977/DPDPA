import { createFileRoute, Link } from "@tanstack/react-router";
import { NoOrganization } from "../../../components/shared/index.tsx";
import { linkClass } from "../../../components/ui/index.ts";
import { AiView } from "../../../features/records/components/ai.tsx";
import { aiQueryOptions } from "../../../queries/records/index.ts";
import { activitiesQueryOptions, registersQueryOptions } from "../../../queries/ropa/index.ts";

export const Route = createFileRoute("/_authenticated/ai-systems/$aiSystemId")({
  loader: async ({ context, params }) => {
    if (!context.orgId) return;
    await Promise.all([
      context.queryClient.ensureQueryData(aiQueryOptions(context.orgId, params.aiSystemId)),
      context.queryClient.ensureQueryData(registersQueryOptions(context.orgId)),
      context.queryClient.ensureQueryData(activitiesQueryOptions(context.orgId)),
    ]);
  },
  head: () => ({ meta: [{ title: "AI system · DPDPA" }] }),
  component: AiSystemPage,
  notFoundComponent: () => (
    <div className="p-6 text-sm">
      AI system not found.{" "}
      <Link to="/ai-systems" className={linkClass}>
        Back to the AI register
      </Link>
    </div>
  ),
});

function AiSystemPage() {
  const { aiSystemId } = Route.useParams();
  const orgId = Route.useRouteContext({ select: (c) => c.orgId });
  if (!orgId) return <NoOrganization />;
  return (
    <>
      <Link to="/ai-systems" className={`${linkClass} mb-3 inline-block text-sm`}>
        ← AI register
      </Link>
      <AiView orgId={orgId} aiSystemId={aiSystemId} />
    </>
  );
}
