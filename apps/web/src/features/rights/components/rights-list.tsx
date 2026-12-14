import { useSuspenseQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { DataTable, StatusChip, type Column } from "../../../components/data/index.tsx";
import { FilterCheck, FilterSelect } from "../../../components/data/filter-select.tsx";
import { formatDate } from "../../../lib/formatters/index.ts";
import { relativeTo } from "../../../lib/time.ts";
import { rightsListQueryOptions } from "../../../queries/rights/index.ts";
import type { RightsRow } from "../../../server/mappers/rights.ts";
import { CHANNEL_LABEL, RIGHTS_STATUS_LABEL, RIGHTS_STATUS_TONES, RIGHTS_TYPE_LABEL } from "../constants/index.ts";
import { RIGHTS_STATUSES, RIGHTS_TYPES, type RightsListSearch } from "../schemas/index.ts";

export function RightsFilters({ search }: { search: RightsListSearch }) {
  const navigate = useNavigate({ from: "/rights/" });
  const set = (patch: Partial<RightsListSearch>) =>
    navigate({ search: (prev) => ({ ...prev, ...patch }), replace: true });
  return (
    <div className="flex flex-wrap items-end gap-4">
      <FilterSelect
        label="Status"
        value={search.status}
        options={RIGHTS_STATUSES}
        optionLabel={(s) => RIGHTS_STATUS_LABEL[s] ?? s}
        onChange={(status) => set({ status })}
      />
      <FilterSelect
        label="Type"
        value={search.type}
        options={RIGHTS_TYPES}
        optionLabel={(t) => RIGHTS_TYPE_LABEL[t]}
        onChange={(type) => set({ type })}
      />
      <FilterCheck label="Overdue" value={search.overdue} onChange={(overdue) => set({ overdue })} />
      <FilterCheck label="Assigned to me" value={search.mine} onChange={(mine) => set({ mine })} />
    </div>
  );
}

/** Queue of requests; PII-free rows (contact details only on the request page). */
export function RightsTable({ orgId, search }: { orgId: string; search: RightsListSearch }) {
  const { data } = useSuspenseQuery(rightsListQueryOptions(orgId, search));
  const now = data.generatedAt;
  const columns: Column<RightsRow>[] = [
    {
      key: "ref",
      header: "Request",
      cell: (r) => (
        <Link to="/rights/$requestId" params={{ requestId: r.id }} className="font-medium hover:underline">
          <span className="text-muted">{r.reference}</span> {RIGHTS_TYPE_LABEL[r.type]}
        </Link>
      ),
    },
    {
      key: "status",
      header: "Status",
      cell: (r) => <StatusChip status={r.status} tones={RIGHTS_STATUS_TONES} label={RIGHTS_STATUS_LABEL[r.status]} />,
    },
    {
      key: "due",
      header: "Due",
      cell: (r) =>
        r.dueAt ? (
          <span className={r.overdue ? "text-danger" : undefined}>
            {r.overdue ? "Overdue, was due " : ""}
            {relativeTo(r.dueAt, now)}
          </span>
        ) : (
          <span className="text-muted">Clock not started</span>
        ),
    },
    { key: "channel", header: "Channel", cell: (r) => CHANNEL_LABEL[r.channel] ?? r.channel },
    { key: "received", header: "Received", cell: (r) => formatDate(r.createdAt) },
  ];
  return <DataTable rows={data.rows} columns={columns} rowKey={(r) => r.id} empty="No requests match these filters" caption="Rights requests" />;
}
