import { createFileRoute, Link } from "@tanstack/react-router";
import { NoOrganization } from "../../../components/shared/index.tsx";
import { linkClass } from "../../../components/ui/index.ts";
import { RoomView } from "../../../features/auditor/components/rooms.tsx";
import { auditorRoomQueryOptions } from "../../../queries/auditor/index.ts";

export const Route = createFileRoute("/_authenticated/auditor-rooms/$roomId")({
  loader: async ({ context, params }) => {
    if (context.orgId) await context.queryClient.ensureQueryData(auditorRoomQueryOptions(context.orgId, params.roomId));
  },
  head: () => ({ meta: [{ title: "Auditor room · DPDPA" }] }),
  component: RoomPage,
  notFoundComponent: () => (
    <div className="p-6 text-sm">
      Room not found.{" "}
      <Link to="/auditor-rooms" className={linkClass}>
        Back to auditor rooms
      </Link>
    </div>
  ),
});

function RoomPage() {
  const { roomId } = Route.useParams();
  const orgId = Route.useRouteContext({ select: (c) => c.orgId });
  if (!orgId) return <NoOrganization />;
  return (
    <>
      <Link to="/auditor-rooms" className={`${linkClass} mb-3 inline-block text-sm`}>
        ← Auditor rooms
      </Link>
      <RoomView orgId={orgId} roomId={roomId} />
    </>
  );
}
