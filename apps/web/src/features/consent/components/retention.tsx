import { useSuspenseQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { DataTable, StatusChip, type Column } from "../../../components/data/index.tsx";
import { Label, ListBox, Select } from "../../../components/ui/index.ts";
import { formatDate, humanize } from "../../../lib/formatters/index.ts";
import { retentionQueryOptions } from "../../../queries/consent/index.ts";
import type { RetentionRow } from "../utils/rules.ts";

const WINDOWS = [7, 30, 90, 365] as const;

/** Who becomes due for retention erasure (s.8(7), r.8) within the window. */
export function RetentionView({ orgId, days }: { orgId: string; days: number }) {
  const { data } = useSuspenseQuery(retentionQueryOptions(orgId, days));
  const navigate = useNavigate({ from: "/retention/" });
  const columns: Column<RetentionRow>[] = [
    {
      key: "who",
      header: "Data Principal",
      cell: (r) => (
        <Link to="/principals/$principalId" params={{ principalId: r.principalId }} className="hover:underline">
          {r.externalRef}
        </Link>
      ),
    },
    { key: "why", header: "Reason", cell: (r) => (r.reason ? humanize(r.reason) : "—") },
    { key: "due", header: "Due", cell: (r) => formatDate(r.dueAt) },
    { key: "last", header: "Last active", cell: (r) => formatDate(r.lastActiveAt) },
    {
      key: "state",
      header: "",
      cell: (r) =>
        r.scheduled ? <StatusChip status="scheduled" tones={{ scheduled: "danger" }} label="Notice sent, erasure scheduled" /> : null,
    },
  ];
  return (
    <div className="flex flex-col gap-4">
      <Select
        className="w-48"
        selectedKey={String(days)}
        onSelectionChange={(k) => navigate({ search: { days: Number(k) }, replace: true })}
      >
        <Label>Within</Label>
        <Select.Trigger>
          <Select.Value />
          <Select.Indicator />
        </Select.Trigger>
        <Select.Popover>
          <ListBox>
            {WINDOWS.map((d) => (
              <ListBox.Item key={d} id={String(d)} textValue={`${d} days`}>
                {d} days
                <ListBox.ItemIndicator />
              </ListBox.Item>
            ))}
          </ListBox>
        </Select.Popover>
      </Select>
      <DataTable rows={data} columns={columns} rowKey={(r) => r.principalId} empty="Nobody becomes due in this window" caption="Retention preview" />
    </div>
  );
}
