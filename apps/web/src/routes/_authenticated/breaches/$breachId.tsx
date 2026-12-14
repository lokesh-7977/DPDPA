import { createFileRoute, Link } from "@tanstack/react-router";
import { NoOrganization } from "../../../components/shared/index.tsx";
import { linkClass } from "../../../components/ui/index.ts";
import { BreachDetailView } from "../../../features/breaches/components/breach-detail.tsx";
import { breachQueryOptions } from "../../../queries/breaches/index.ts";

export const Route = createFileRoute("/_authenticated/breaches/$breachId")({
  // A breach of another org (after an org switch) is a 404 → the not-found screen.
  loader: async ({ context, params }) => {
    if (context.orgId) {
      await context.queryClient.ensureQueryData(breachQueryOptions(context.orgId, params.breachId));
    }
  },
  head: () => ({ meta: [{ title: "Breach · DPDPA" }] }),
  component: BreachPage,
  notFoundComponent: () => (
    <div className="p-6 text-sm">
      Breach not found in this organization.{" "}
      <Link to="/breaches" className={linkClass}>
        Back to breaches
      </Link>
    </div>
  ),
});

function BreachPage() {
  const { breachId } = Route.useParams();
  const orgId = Route.useRouteContext({ select: (c) => c.orgId });
  if (!orgId) return <NoOrganization />;
  return (
    <>
      <Link to="/breaches" className={`${linkClass} mb-3 inline-block text-sm`}>
        ← Breaches
      </Link>
      <BreachDetailView orgId={orgId} breachId={breachId} />
    </>
  );
}
