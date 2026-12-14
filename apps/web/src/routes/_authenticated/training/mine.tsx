import { createFileRoute } from "@tanstack/react-router";
import { NoOrganization, PageHeader } from "../../../components/shared/index.tsx";
import { MyTraining } from "../../../features/workforce/components/training.tsx";
import { myTrainingQueryOptions } from "../../../queries/workforce/index.ts";

export const Route = createFileRoute("/_authenticated/training/mine")({
  loader: async ({ context }) => {
    if (context.orgId) await context.queryClient.ensureQueryData(myTrainingQueryOptions(context.orgId));
  },
  head: () => ({ meta: [{ title: "My training · DPDPA" }] }),
  component: MyTrainingPage,
});

function MyTrainingPage() {
  const orgId = Route.useRouteContext({ select: (c) => c.orgId });
  if (!orgId) return <NoOrganization />;
  return (
    <>
      <PageHeader title="My training" description="Courses assigned to you. Mark each one complete when you have done it." />
      <MyTraining orgId={orgId} />
    </>
  );
}
