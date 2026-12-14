import { createFileRoute } from "@tanstack/react-router";
import { NoOrganization, PageHeader } from "../../../components/shared/index.tsx";
import { ProgramSetup } from "../../../features/program/components/setup.tsx";
import { programQueryOptions } from "../../../queries/program/index.ts";

export const Route = createFileRoute("/_authenticated/setup/")({
  loader: async ({ context }) => {
    if (context.orgId) await context.queryClient.ensureQueryData(programQueryOptions(context.orgId));
  },
  head: () => ({ meta: [{ title: "Programme setup · DPDPA" }] }),
  component: SetupPage,
});

function SetupPage() {
  const orgId = Route.useRouteContext({ select: (c) => c.orgId });
  if (!orgId) return <NoOrganization />;
  return (
    <>
      <PageHeader
        title="Programme setup"
        description="Eleven questions decide which controls apply and which policies you need."
      />
      <ProgramSetup orgId={orgId} />
    </>
  );
}
