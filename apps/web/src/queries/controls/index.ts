import { queryOptions } from "@tanstack/react-query";
import type { ControlListSearch } from "../../features/controls/schemas/index.ts";
import { getBacklog, getControl, listControls } from "../../server/functions/controls/index.ts";
import type { ControlFramework } from "../../types/api.ts";

export const controlsKeys = {
  all: (orgId: string) => ["controls", orgId] as const,
  list: (orgId: string, s: ControlListSearch) => [...controlsKeys.all(orgId), "list", s] as const,
  detail: (orgId: string, framework: string, code: string) =>
    [...controlsKeys.all(orgId), "detail", framework, code] as const,
  backlog: (orgId: string) => [...controlsKeys.all(orgId), "backlog"] as const,
};

export const controlListQueryOptions = (orgId: string, search: ControlListSearch) =>
  queryOptions({
    queryKey: controlsKeys.list(orgId, search),
    queryFn: () => listControls({ data: { orgId, ...search } }),
  });

export const controlQueryOptions = (orgId: string, framework: ControlFramework, code: string) =>
  queryOptions({
    queryKey: controlsKeys.detail(orgId, framework, code),
    queryFn: () => getControl({ data: { orgId, framework, code } }),
  });

export const backlogQueryOptions = (orgId: string) =>
  queryOptions({
    queryKey: controlsKeys.backlog(orgId),
    queryFn: () => getBacklog({ data: { orgId } }),
  });
