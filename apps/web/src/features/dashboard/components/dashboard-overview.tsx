import { Spinner } from "../../../components/ui/index.ts";
import { formatDateTime } from "../../../lib/formatters/index.ts";
import { useOverviewRefreshing, useOverviewTime } from "../hooks/index.ts";
import { BacklogCard, BreachesCard, OverdueTasksCard, RightsCard } from "./deadline-cards.tsx";
import { ReadinessCard, ScoreCard } from "./score-cards.tsx";

/**
 * Dashboard layout. Legal clocks first (breaches: 72 h; rights: response deadline), then the
 * score and readiness, then the work queue.
 */
export function DashboardOverview({ orgId }: { orgId: string }) {
  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 lg:grid-cols-2">
        <BreachesCard orgId={orgId} />
        <RightsCard orgId={orgId} />
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <ScoreCard orgId={orgId} />
        <ReadinessCard orgId={orgId} />
        <OverdueTasksCard orgId={orgId} />
      </div>
      <BacklogCard orgId={orgId} />
      <UpdatedAt orgId={orgId} />
    </div>
  );
}

/** Isolated so the refresh spinner re-renders only this line, not the cards. */
function UpdatedAt({ orgId }: { orgId: string }) {
  const at = useOverviewTime(orgId);
  const refreshing = useOverviewRefreshing(orgId);
  return (
    <p className="flex items-center gap-2 text-xs text-muted" aria-live="polite">
      Updated {formatDateTime(at)}
      {refreshing ? <Spinner size="sm" aria-label="Refreshing" /> : null}
    </p>
  );
}
