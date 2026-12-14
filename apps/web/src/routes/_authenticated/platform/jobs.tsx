import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { PageHeader } from "../../../components/shared/index.tsx";
import { PlatformJobs } from "../../../features/platform/components/platform.tsx";
import { platformJobsQueryOptions } from "../../../queries/platform/index.ts";
import { JOB_STATUSES } from "../../../server/functions/platform/index.ts";

export const Route = createFileRoute("/_authenticated/platform/jobs")({
  validateSearch: z.object({ status: z.enum(JOB_STATUSES).optional().catch(undefined) }),
  loaderDeps: ({ search }) => search,
  loader: ({ context, deps }) => context.queryClient.ensureQueryData(platformJobsQueryOptions(deps.status)),
  head: () => ({ meta: [{ title: "Job queue · Platform" }] }),
  component: JobsPage,
});

function JobsPage() {
  const { status } = Route.useSearch();
  return (
    <>
      <PageHeader title="Job queue" description="Background work across organizations. Dead jobs need a look." />
      <PlatformJobs status={status} />
    </>
  );
}
