import { createFileRoute } from "@tanstack/react-router";
import { NoOrganization, PageHeader } from "../../../components/shared/index.tsx";
import { DraftFromProgramButton, PolicyTable } from "../../../features/program/components/policies.tsx";
import { policiesQueryOptions } from "../../../queries/program/index.ts";

export const Route = createFileRoute("/_authenticated/policies/")({
  loader: async ({ context }) => {
    if (context.orgId) await context.queryClient.ensureQueryData(policiesQueryOptions(context.orgId));
  },
  head: () => ({ meta: [{ title: "Policies · DPDPA" }] }),
  component: PoliciesPage,
});

function PoliciesPage() {
  const orgId = Route.useRouteContext({ select: (c) => c.orgId });
  if (!orgId) return <NoOrganization />;
  return (
    <>
      <PageHeader
        title="Policies"
        description="Drafted from your facts, approved by a DPO / admin who did not write them, read by every member."
        actions={<DraftFromProgramButton orgId={orgId} />}
      />
      <PolicyTable orgId={orgId} />
    </>
  );
}
