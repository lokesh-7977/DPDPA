import { createFileRoute } from "@tanstack/react-router";
import { NoOrganization, PageHeader } from "../../../components/shared/index.tsx";
import { AiTable, CreateAiButton } from "../../../features/records/components/ai.tsx";
import { aiListQueryOptions } from "../../../queries/records/index.ts";

export const Route = createFileRoute("/_authenticated/ai-systems/")({
  loader: async ({ context }) => {
    if (context.orgId) await context.queryClient.ensureQueryData(aiListQueryOptions(context.orgId));
  },
  head: () => ({ meta: [{ title: "AI register · DPDPA" }] }),
  component: AiPage,
});

function AiPage() {
  const orgId = Route.useRouteContext({ select: (c) => c.orgId });
  if (!orgId) return <NoOrganization />;
  return (
    <>
      <PageHeader
        title="AI register"
        description="AI systems, models and AI providers you use, the personal data reaching them, risk tier and approval."
        actions={<CreateAiButton orgId={orgId} />}
      />
      <AiTable orgId={orgId} />
    </>
  );
}
