import { queryOptions } from "@tanstack/react-query";
import { auditorData, auditorRoom, getAuditorRoom, listAuditorRooms, type AuditorView } from "../../server/functions/auditor/index.ts";

export const auditorRoomKeys = {
  all: (orgId: string) => ["auditor-rooms", orgId] as const,
  list: (orgId: string) => [...auditorRoomKeys.all(orgId), "list"] as const,
  detail: (orgId: string, id: string) => [...auditorRoomKeys.all(orgId), "detail", id] as const,
};

/** Auditor side: keyed apart from every member query (a different identity). */
export const auditorPortalKeys = {
  all: ["auditor-portal"] as const,
  room: () => [...auditorPortalKeys.all, "room"] as const,
  view: (v: AuditorView) => [...auditorPortalKeys.all, "view", v] as const,
};

export const auditorRoomsQueryOptions = (orgId: string) =>
  queryOptions({ queryKey: auditorRoomKeys.list(orgId), queryFn: () => listAuditorRooms({ data: { orgId } }) });
export const auditorRoomQueryOptions = (orgId: string, roomId: string) =>
  queryOptions({ queryKey: auditorRoomKeys.detail(orgId, roomId), queryFn: () => getAuditorRoom({ data: { orgId, roomId } }) });

export const auditorSessionQueryOptions = () =>
  queryOptions({ queryKey: auditorPortalKeys.room(), queryFn: () => auditorRoom(), staleTime: 60_000 });
export const auditorViewQueryOptions = (view: AuditorView) =>
  queryOptions({ queryKey: auditorPortalKeys.view(view), queryFn: () => auditorData({ data: view }) });
