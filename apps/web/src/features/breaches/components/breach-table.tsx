import { useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { DataTable, StatusChip, type Column } from "../../../components/data/index.tsx";
import { formatDateTime } from "../../../lib/formatters/index.ts";
import { hoursLeft, relativeTo } from "../../../lib/time.ts";
import { breachListQueryOptions } from "../../../queries/breaches/index.ts";
import type { BreachRow } from "../../../server/mappers/breaches.ts";
import { SEVERITY_TONES, STATUS_TONES } from "../constants/index.ts";
import type { BreachListSearch } from "../schemas/index.ts";

export function BreachTable({ orgId, search }: { orgId: string; search: BreachListSearch }) {
  const { data } = useSuspenseQuery(breachListQueryOptions(orgId, search));
  const now = data.generatedAt;

  const columns: Column<BreachRow>[] = [
    {
      key: "breach",
      header: "Breach",
      cell: (b) => (
        <Link to="/breaches/$breachId" params={{ breachId: b.id }} className="font-medium hover:underline">
          <span className="text-muted">{b.reference}</span> {b.title}
        </Link>
      ),
    },
    { key: "sev", header: "Severity", cell: (b) => <StatusChip status={b.severity} tones={SEVERITY_TONES} /> },
    { key: "status", header: "Status", cell: (b) => <StatusChip status={b.status} tones={STATUS_TONES} /> },
    { key: "aware", header: "Aware", cell: (b) => formatDateTime(b.awareAt) },
    {
      key: "board",
      header: "Board report",
      cell: (b) => {
        if (b.boardReportSent) return <span className="text-success">Sent</span>;
        const urgent = b.boardReportOverdue || hoursLeft(b.boardReportDueAt, now) < 24;
        return (
          <span className={urgent ? "text-danger" : undefined}>
            {b.boardReportOverdue ? "Overdue, was due " : "Due "}
            {relativeTo(b.boardReportDueAt, now)}
          </span>
        );
      },
    },
  ];

  return (
    <DataTable
      rows={data.rows}
      columns={columns}
      rowKey={(b) => b.id}
      empty="No breaches match these filters"
      caption="Breach register"
    />
  );
}
