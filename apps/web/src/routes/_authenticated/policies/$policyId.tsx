import { createFileRoute, Link } from "@tanstack/react-router";
import { z } from "zod";
import { NoOrganization } from "../../../components/shared/index.tsx";
import { linkClass } from "../../../components/ui/index.ts";
import { PolicyView } from "../../../features/program/components/policies.tsx";
import { UuidSchema } from "../../../lib/validation/index.ts";
import { policyQueryOptions } from "../../../queries/program/index.ts";

export const Route = createFileRoute("/_authenticated/policies/$policyId")({
  validateSearch: z.object({ v: UuidSchema.optional().catch(undefined) }),
  loader: async ({ context, params }) => {
    if (context.orgId) await context.queryClient.ensureQueryData(policyQueryOptions(context.orgId, params.policyId));
  },
  head: () => ({ meta: [{ title: "Policy · DPDPA" }] }),
  component: PolicyPage,
  notFoundComponent: () => (
    <div className="p-6 text-sm">
      Policy not found.{" "}
      <Link to="/policies" className={linkClass}>
        Back to policies
      </Link>
    </div>
  ),
});

function PolicyPage() {
  const { policyId } = Route.useParams();
  const { v } = Route.useSearch();
  const orgId = Route.useRouteContext({ select: (c) => c.orgId });
  if (!orgId) return <NoOrganization />;
  return (
    <>
      <Link to="/policies" className={`${linkClass} mb-3 inline-block text-sm`}>
        ← Policies
      </Link>
      <PolicyView orgId={orgId} policyId={policyId} versionId={v} />
    </>
  );
}
