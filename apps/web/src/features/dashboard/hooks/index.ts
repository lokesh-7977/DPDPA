import { useSuspenseQuery } from "@tanstack/react-query";
import { dashboardOverviewQueryOptions } from "../../../queries/dashboard/options.ts";
import type { DashboardOverview } from "../../../types/api.ts";

type SectionKey = Exclude<keyof DashboardOverview, "generatedAt">;

// Selectors live at module scope: stable references, so Query re-runs a selector only when the
// data changes, and each card re-renders only when its own section changes.
const selectors = {
  score: (d: DashboardOverview) => d.score,
  readiness: (d: DashboardOverview) => d.readiness,
  rights: (d: DashboardOverview) => d.rights,
  breaches: (d: DashboardOverview) => d.breaches,
  tasks: (d: DashboardOverview) => d.tasks,
  backlog: (d: DashboardOverview) => d.backlog,
} satisfies { [K in SectionKey]: (d: DashboardOverview) => DashboardOverview[K] };

const selectGeneratedAt = (d: DashboardOverview) => d.generatedAt;

/** One section of the overview (prefetched by the route loader: never suspends on first view). */
export function useOverviewSection<K extends SectionKey>(orgId: string, key: K): DashboardOverview[K] {
  const select = selectors[key] as (d: DashboardOverview) => DashboardOverview[K];
  return useSuspenseQuery({ ...dashboardOverviewQueryOptions(orgId), select }).data;
}

/**
 * Server time the overview was built. Relative times ("due in 5 h") are computed against it, not
 * Date.now(), so server HTML and client hydration render the same text.
 */
export function useOverviewTime(orgId: string): string {
  return useSuspenseQuery({ ...dashboardOverviewQueryOptions(orgId), select: selectGeneratedAt })
    .data;
}

/** Background refresh in progress (for a subtle indicator only). */
export function useOverviewRefreshing(orgId: string): boolean {
  const q = useSuspenseQuery(dashboardOverviewQueryOptions(orgId));
  return q.isFetching;
}
