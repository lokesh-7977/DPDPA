import { createFileRoute } from "@tanstack/react-router";
import { NoOrganization, PageHeader } from "../../../components/shared/index.tsx";
import { ApiKeysView, CreateApiKeyButton } from "../../../features/admin/components/admin.tsx";
import { apiKeysQueryOptions } from "../../../queries/admin/index.ts";

export const Route = createFileRoute("/_authenticated/api-keys/")({
  loader: async ({ context }) => {
    if (context.orgId) await context.queryClient.ensureQueryData(apiKeysQueryOptions(context.orgId));
  },
  head: () => ({ meta: [{ title: "API keys · DPDPA" }] }),
  component: ApiKeysPage,
});

function ApiKeysPage() {
  const orgId = Route.useRouteContext({ select: (c) => c.orgId });
  if (!orgId) return <NoOrganization />;
  return (
    <>
      <PageHeader
        title="API keys"
        description="For your systems (consents, rights, erasure), CI code scans and AI assistants (read-only MCP)."
        actions={<CreateApiKeyButton orgId={orgId} />}
      />
      <ApiKeysView orgId={orgId} />
    </>
  );
}
