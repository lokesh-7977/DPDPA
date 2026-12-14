import { useNavigate } from "@tanstack/react-router";
import { FilterCheck, FilterSelect } from "../../../components/data/filter-select.tsx";
import { BREACH_SEVERITIES, BREACH_STATUSES, type BreachListSearch } from "../schemas/index.ts";

/** Filters write to the URL search; the route loader re-runs with them (no effect). */
export function BreachFilters({ search }: { search: BreachListSearch }) {
  const navigate = useNavigate({ from: "/breaches/" });
  const set = (patch: Partial<BreachListSearch>) =>
    navigate({ search: (prev) => ({ ...prev, ...patch }), replace: true });

  return (
    <div className="flex flex-wrap items-end gap-4">
      <FilterSelect label="Status" value={search.status} options={BREACH_STATUSES} onChange={(status) => set({ status })} />
      <FilterSelect label="Severity" value={search.severity} options={BREACH_SEVERITIES} onChange={(severity) => set({ severity })} />
      <FilterCheck label="Board report overdue" value={search.reportOverdue} onChange={(reportOverdue) => set({ reportOverdue })} />
    </div>
  );
}
