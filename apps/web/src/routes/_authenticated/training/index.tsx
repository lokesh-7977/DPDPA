import { createFileRoute, Link } from "@tanstack/react-router";
import { NoOrganization, PageHeader } from "../../../components/shared/index.tsx";
import { buttonVariants } from "../../../components/ui/index.ts";
import { CourseButton, OverdueTraining, TrainingOverview } from "../../../features/workforce/components/training.tsx";
import { usersQueryOptions } from "../../../queries/users/options.ts";
import { trainingQueryOptions } from "../../../queries/workforce/index.ts";

export const Route = createFileRoute("/_authenticated/training/")({
  loader: async ({ context }) => {
    if (!context.orgId) return;
    await Promise.all([
      context.queryClient.ensureQueryData(trainingQueryOptions(context.orgId)),
      context.queryClient.ensureQueryData(usersQueryOptions(context.orgId)),
    ]);
  },
  head: () => ({ meta: [{ title: "Training · DPDPA" }] }),
  component: TrainingPage,
});

function TrainingPage() {
  const orgId = Route.useRouteContext({ select: (c) => c.orgId });
  if (!orgId) return <NoOrganization />;
  return (
    <>
      <PageHeader
        title="Training"
        description="Privacy and security training for current members, with recurring cycles and completion."
        actions={
          <div className="flex flex-wrap gap-2">
            <Link to="/training/mine" className={buttonVariants({ variant: "outline", size: "sm" })}>
              My training
            </Link>
            <CourseButton orgId={orgId} />
          </div>
        }
      />
      <div className="flex flex-col gap-5">
        <TrainingOverview orgId={orgId} />
        <OverdueTraining orgId={orgId} />
      </div>
    </>
  );
}
