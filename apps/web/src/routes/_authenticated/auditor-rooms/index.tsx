import { createFileRoute } from "@tanstack/react-router";
import { NoOrganization, PageHeader } from "../../../components/shared/index.tsx";
import { OpenRoomButton, RoomTable } from "../../../features/auditor/components/rooms.tsx";
import { auditorRoomsQueryOptions } from "../../../queries/auditor/index.ts";

export const Route = createFileRoute("/_authenticated/auditor-rooms/")({
  loader: async ({ context }) => {
    if (context.orgId) await context.queryClient.ensureQueryData(auditorRoomsQueryOptions(context.orgId));
  },
  head: () => ({ meta: [{ title: "Auditor rooms · DPDPA" }] }),
  component: RoomsPage,
});

function RoomsPage() {
  const orgId = Route.useRouteContext({ select: (c) => c.orgId });
  if (!orgId) return <NoOrganization />;
  return (
    <>
      <PageHeader
        title="Auditor rooms"
        description="Read-only rooms for external auditors: you choose what they see and for how long; every page they open is logged."
        actions={<OpenRoomButton orgId={orgId} />}
      />
      <RoomTable orgId={orgId} />
    </>
  );
}
