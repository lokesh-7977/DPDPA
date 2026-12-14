import { queryOptions } from "@tanstack/react-query";
import { getDashboardOverview } from "../../server/functions/dashboard/index.ts";
import { dashboardKeys } from "./keys.ts";

/**
 * Whole dashboard in one query. Deadlines (rights, breaches) move, so it refreshes every minute
 * while the tab is visible (Query pauses intervals in background tabs) and on window focus.
 */
export const dashboardOverviewQueryOptions = (orgId: string) =>
  queryOptions({
    queryKey: dashboardKeys.overview(orgId),
    queryFn: () => getDashboardOverview({ data: { orgId } }),
    staleTime: 30_000,
    refetchInterval: 60_000,
  });
