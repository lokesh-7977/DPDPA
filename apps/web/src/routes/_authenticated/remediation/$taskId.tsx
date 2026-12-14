import { createFileRoute, Link } from "@tanstack/react-router";
import { NoOrganization } from "../../../components/shared/index.tsx";
import { linkClass } from "../../../components/ui/index.ts";
import { TaskDetailView } from "../../../features/remediation/components/tasks.tsx";
import { taskQueryOptions } from "../../../queries/remediation/index.ts";

export const Route = createFileRoute("/_authenticated/remediation/$taskId")({
  loader: async ({ context, params }) => {
    if (context.orgId) await context.queryClient.ensureQueryData(taskQueryOptions(context.orgId, params.taskId));
  },
  head: () => ({ meta: [{ title: "Task · DPDPA" }] }),
  component: TaskPage,
  notFoundComponent: () => (
    <div className="p-6 text-sm">
      Task not found in this organization.{" "}
      <Link to="/remediation" className={linkClass}>
        Back to remediation
      </Link>
    </div>
  ),
});

function TaskPage() {
  const { taskId } = Route.useParams();
  const orgId = Route.useRouteContext({ select: (c) => c.orgId });
  if (!orgId) return <NoOrganization />;
  return (
    <>
      <Link to="/remediation" className={`${linkClass} mb-3 inline-block text-sm`}>
        ← Remediation
      </Link>
      <TaskDetailView orgId={orgId} taskId={taskId} />
    </>
  );
}
