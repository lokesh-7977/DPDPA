import { useSuspenseQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { DataTable, StatusChip, type Column } from "../../../components/data/index.tsx";
import { FilterSelect } from "../../../components/data/filter-select.tsx";
import { Label, ProgressBar, Tabs } from "../../../components/ui/index.ts";
import { controlListQueryOptions } from "../../../queries/controls/index.ts";
import type { ControlRow } from "../../../server/mappers/controls.ts";
import { CHECK_TONES, CONTROL_STATUS_LABEL, CONTROL_STATUS_TONES, FRAMEWORK_LABEL } from "../constants/index.ts";
import { CONTROL_STATUSES, FRAMEWORKS, type ControlListSearch } from "../schemas/index.ts";

export function ControlList({ orgId, search }: { orgId: string; search: ControlListSearch }) {
  const { data } = useSuspenseQuery(controlListQueryOptions(orgId, search));
  const navigate = useNavigate({ from: "/controls/" });
  const set = (patch: Partial<ControlListSearch>) => navigate({ search: (p) => ({ ...p, ...patch }), replace: true });
  const readiness = data.readiness.find((r) => r.framework === search.framework);

  const columns: Column<ControlRow>[] = [
    {
      key: "control",
      header: "Control",
      cell: (c) => (
        <Link
          to="/controls/$framework/$code"
          params={{ framework: c.framework, code: c.code }}
          className="font-medium hover:underline"
        >
          <span className="text-muted">{c.code}</span> {c.title}
        </Link>
      ),
    },
    {
      key: "status",
      header: "Status",
      cell: (c) => <StatusChip status={c.status} tones={CONTROL_STATUS_TONES} label={CONTROL_STATUS_LABEL[c.status]} />,
    },
    {
      key: "check",
      header: "Automatic check",
      cell: (c) =>
        c.check ? (
          <span title={c.check.reason}>
            <StatusChip status={c.check.result} tones={CHECK_TONES} />
          </span>
        ) : (
          <span className="text-muted">—</span>
        ),
    },
    {
      key: "evidence",
      header: "Evidence",
      cell: (c) => (
        <span className="text-xs">
          {c.evidenceCounts.current} current
          {c.evidenceCounts.pending ? <span className="text-warning"> · {c.evidenceCounts.pending} to review</span> : null}
          {c.evidenceCounts.expired ? <span className="text-muted"> · {c.evidenceCounts.expired} expired</span> : null}
        </span>
      ),
    },
    {
      key: "review",
      header: "Review",
      cell: (c) => (c.reviewOverdue ? <span className="text-danger">Overdue</span> : <span className="text-muted">On schedule</span>),
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      <Tabs
        selectedKey={search.framework}
        onSelectionChange={(k) => {
          const f = FRAMEWORKS.find((x) => x === k);
          if (f) set({ framework: f, status: undefined });
        }}
      >
        <Tabs.ListContainer>
          <Tabs.List aria-label="Framework">
            {FRAMEWORKS.map((f) => (
              <Tabs.Tab key={f} id={f}>
                {FRAMEWORK_LABEL[f]}
                <Tabs.Indicator />
              </Tabs.Tab>
            ))}
          </Tabs.List>
        </Tabs.ListContainer>
      </Tabs>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <FilterSelect
          label="Status"
          value={search.status}
          options={CONTROL_STATUSES}
          optionLabel={(s) => CONTROL_STATUS_LABEL[s] ?? s}
          onChange={(status) => set({ status })}
        />
        {readiness ? (
          <ProgressBar value={readiness.percent} size="sm" className="w-72" color={readiness.percent >= 85 ? "success" : readiness.percent >= 50 ? "warning" : "danger"}>
            <div className="flex justify-between text-sm">
              <Label>Readiness</Label>
              <span className="tabular-nums text-muted">
                {readiness.met}/{readiness.applicable} · <ProgressBar.Output />
              </span>
            </div>
            <ProgressBar.Track>
              <ProgressBar.Fill />
            </ProgressBar.Track>
          </ProgressBar>
        ) : null}
      </div>
      <DataTable rows={data.rows} columns={columns} rowKey={(c) => c.id} empty="No controls match" caption="Controls" />
    </div>
  );
}
