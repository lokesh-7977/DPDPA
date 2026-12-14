import { createFileRoute } from "@tanstack/react-router";
import { NoOrganization, PageHeader } from "../../../components/shared/index.tsx";
import { CreateNoticeButton, NoticeList } from "../../../features/notices/components/notices.tsx";
import { noticesQueryOptions } from "../../../queries/notices/index.ts";

export const Route = createFileRoute("/_authenticated/notices/")({
  loader: async ({ context }) => {
    if (context.orgId) await context.queryClient.ensureQueryData(noticesQueryOptions(context.orgId));
  },
  head: () => ({ meta: [{ title: "Notices · DPDPA" }] }),
  component: NoticesPage,
});

function NoticesPage() {
  const orgId = Route.useRouteContext({ select: (c) => c.orgId });
  if (!orgId) return <NoOrganization />;
  return (
    <>
      <PageHeader
        title="Notices"
        description="The notice shown with every consent request (DPDPA s.5, r.3). Published versions are frozen."
        actions={<CreateNoticeButton orgId={orgId} />}
      />
      <NoticeList orgId={orgId} />
    </>
  );
}
