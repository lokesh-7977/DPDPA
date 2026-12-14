import { createFileRoute, Link } from "@tanstack/react-router";
import { NoOrganization } from "../../../components/shared/index.tsx";
import { linkClass } from "../../../components/ui/index.ts";
import { RiskView } from "../../../features/risks/components/risks.tsx";
import { riskQueryOptions } from "../../../queries/risks/index.ts";
import { usersQueryOptions } from "../../../queries/users/options.ts";

export const Route = createFileRoute("/_authenticated/risks/$riskId")({
  loader: async ({ context, params }) => {
    if (!context.orgId) return;
    await Promise.all([
      context.queryClient.ensureQueryData(riskQueryOptions(context.orgId, params.riskId)),
      context.queryClient.ensureQueryData(usersQueryOptions(context.orgId)),
    ]);
  },
  head: () => ({ meta: [{ title: "Risk · DPDPA" }] }),
  component: RiskPage,
  notFoundComponent: () => (
    <div className="p-6 text-sm">
      Risk not found.{" "}
      <Link to="/risks" className={linkClass}>
        Back to the register
      </Link>
    </div>
  ),
});

function RiskPage() {
  const { riskId } = Route.useParams();
  const orgId = Route.useRouteContext({ select: (c) => c.orgId });
  if (!orgId) return <NoOrganization />;
  return (
    <>
      <Link to="/risks" className={`${linkClass} mb-3 inline-block text-sm`}>
        ← Risk register
      </Link>
      <RiskView orgId={orgId} riskId={riskId} />
    </>
  );
}
