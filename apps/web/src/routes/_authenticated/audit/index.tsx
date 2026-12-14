import { createFileRoute } from "@tanstack/react-router";
import { NoOrganization, PageHeader } from "../../../components/shared/index.tsx";
import { AuditView } from "../../../features/admin/components/admin.tsx";
import { auditQueryOptions } from "../../../queries/admin/index.ts";

export const Route = createFileRoute("/_authenticated/audit/")({
  loader: async ({ context }) => {
    if (context.orgId) await context.queryClient.ensureInfiniteQueryData(auditQueryOptions(context.orgId));
  },
  head: () => ({ meta: [{ title: "Audit trail · DPDPA" }] }),
  component: AuditPage,
});

function AuditPage() {
  const orgId = Route.useRouteContext({ select: (c) => c.orgId });
  if (!orgId) return <NoOrganization />;
  return (
    <>
      <PageHeader
        title="Audit trail"
        description="Every change, append-only and hash-chained. Contains no personal data, so it survives erasure."
      />
      <AuditView orgId={orgId} />
    </>
  );
}
