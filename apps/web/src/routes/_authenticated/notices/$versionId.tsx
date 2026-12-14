import { createFileRoute, Link } from "@tanstack/react-router";
import { NoOrganization } from "../../../components/shared/index.tsx";
import { linkClass } from "../../../components/ui/index.ts";
import { NoticeVersionView } from "../../../features/notices/components/notices.tsx";
import { purposesQueryOptions } from "../../../queries/consent/index.ts";
import { noticeVersionQueryOptions, noticesQueryOptions } from "../../../queries/notices/index.ts";

export const Route = createFileRoute("/_authenticated/notices/$versionId")({
  loader: async ({ context, params }) => {
    if (!context.orgId) return;
    await Promise.all([
      context.queryClient.ensureQueryData(noticeVersionQueryOptions(context.orgId, params.versionId)),
      context.queryClient.ensureQueryData(noticesQueryOptions(context.orgId)),
      context.queryClient.ensureQueryData(purposesQueryOptions(context.orgId)),
    ]);
  },
  head: () => ({ meta: [{ title: "Notice · DPDPA" }] }),
  component: NoticeVersionPage,
  notFoundComponent: () => (
    <div className="p-6 text-sm">
      Notice version not found.{" "}
      <Link to="/notices" className={linkClass}>
        Back to notices
      </Link>
    </div>
  ),
});

function NoticeVersionPage() {
  const { versionId } = Route.useParams();
  const orgId = Route.useRouteContext({ select: (c) => c.orgId });
  if (!orgId) return <NoOrganization />;
  return (
    <>
      <Link to="/notices" className={`${linkClass} mb-3 inline-block text-sm`}>
        ← Notices
      </Link>
      <NoticeVersionView orgId={orgId} versionId={versionId} />
    </>
  );
}
