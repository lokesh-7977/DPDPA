import { createFileRoute } from "@tanstack/react-router";
import { NoOrganization, PageHeader } from "../../../components/shared/index.tsx";
import { useCan } from "../../../features/auth/hooks/use-can.ts";
import { CreateTaskButton, TaskFilters, TaskTable } from "../../../features/remediation/components/tasks.tsx";
import { TaskListSearch } from "../../../features/remediation/schemas/index.ts";
import { taskListQueryOptions } from "../../../queries/remediation/index.ts";

export const Route = createFileRoute("/_authenticated/remediation/")({
  validateSearch: TaskListSearch,
  loaderDeps: ({ search }) => search,
  loader: async ({ context, deps }) => {
    if (context.orgId) await context.queryClient.ensureQueryData(taskListQueryOptions(context.orgId, deps));
  },
  head: () => ({ meta: [{ title: "Remediation · DPDPA" }] }),
  component: RemediationPage,
});

function RemediationPage() {
  const orgId = Route.useRouteContext({ select: (c) => c.orgId });
  const search = Route.useSearch();
  const canWrite = useCan("data.write");
  if (!orgId) return <NoOrganization />;
  return (
    <>
      <PageHeader
        title="Remediation"
        description="Work from findings, ROPA / DPIA / AI gaps and risk treatment. Closed automatically when a scan clears linked findings."
        actions={canWrite ? <CreateTaskButton orgId={orgId} /> : null}
      />
      <div className="flex flex-col gap-4">
        <TaskFilters search={search} />
        <TaskTable orgId={orgId} search={search} />
      </div>
    </>
  );
}
