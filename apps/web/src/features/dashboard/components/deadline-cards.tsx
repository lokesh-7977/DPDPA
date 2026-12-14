import { Link } from "@tanstack/react-router";
import { Chip } from "../../../components/ui/index.ts";
import { formatDate } from "../../../lib/formatters/index.ts";
import { PRIORITY_TONE, RIGHTS_TYPE_LABEL, SEVERITY_TONE } from "../constants/index.ts";
import { useOverviewSection, useOverviewTime } from "../hooks/index.ts";
import { hoursLeft, relativeTo } from "../../../lib/time.ts";
import { SectionCard, Stat } from "./section-card.tsx";

const plus = (n: number, capped: boolean) => (capped ? `${n}+` : String(n));

/** Breaches with the r.7 Board report clock (72 h from awareness, or a recorded extension). */
export function BreachesCard({ orgId }: { orgId: string }) {
  const section = useOverviewSection(orgId, "breaches");
  const now = useOverviewTime(orgId);
  return (
    <SectionCard
      title="Open breaches"
      description="Board report due 72 h after awareness (r.7)"
      section={section}
    >
      {(b) => (
        <div className="flex flex-col gap-4">
          <div className="flex gap-8">
            <Stat value={b.open} label="open" tone={b.open > 0 ? "warning" : "success"} />
            <Stat
              value={b.reportOverdue}
              label="Board report overdue"
              tone={b.reportOverdue > 0 ? "danger" : "default"}
            />
          </div>
          {b.items.length > 0 ? (
            <ul className="flex flex-col divide-y divide-separator">
              {b.items.map((x) => {
                const left = hoursLeft(x.boardReportDueAt, now);
                const urgent = !x.boardReportSent && left < 24;
                return (
                  <li key={x.id} className="flex items-start justify-between gap-3 py-2.5 text-sm">
                    <div className="min-w-0">
                      <Link
                        to="/breaches/$breachId"
                        params={{ breachId: x.id }}
                        className="block truncate font-medium hover:underline"
                      >
                        <span className="text-muted">{x.reference}</span> {x.title}
                      </Link>
                      <p className={`text-xs ${urgent ? "text-danger" : "text-muted"}`}>
                        {x.boardReportSent
                          ? "Board report sent"
                          : `Board report ${x.boardReportOverdue ? "overdue" : "due"} ${relativeTo(x.boardReportDueAt, now)}`}
                      </p>
                    </div>
                    <Chip size="sm" variant="soft" color={SEVERITY_TONE[x.severity]}>
                      {x.severity}
                    </Chip>
                  </li>
                );
              })}
            </ul>
          ) : null}
        </div>
      )}
    </SectionCard>
  );
}

/** Data Principal requests with the response deadline running (s.11-14, r.14(3)). */
export function RightsCard({ orgId }: { orgId: string }) {
  const section = useOverviewSection(orgId, "rights");
  const now = useOverviewTime(orgId);
  return (
    <SectionCard
      title="Rights requests"
      description="Verified requests with the response clock running"
      section={section}
    >
      {(r) => (
        <div className="flex flex-col gap-4">
          <div className="flex gap-8">
            <Stat value={plus(r.open, r.capped)} label="open" />
            <Stat value={r.overdue} label="overdue" tone={r.overdue > 0 ? "danger" : "default"} />
          </div>
          {r.items.length > 0 ? (
            <ul className="flex flex-col divide-y divide-separator">
              {r.items.map((x) => (
                <li key={x.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                  <div className="min-w-0">
                    <Link
                      to="/rights/$requestId"
                      params={{ requestId: x.id }}
                      className="block font-medium hover:underline"
                    >
                      <span className="text-muted">{x.reference}</span> {RIGHTS_TYPE_LABEL[x.type]}
                    </Link>
                    <p className={`text-xs ${x.overdue ? "text-danger" : "text-muted"}`}>
                      {x.dueAt
                        ? `${x.overdue ? "Overdue, was due" : "Due"} ${relativeTo(x.dueAt, now)}`
                        : "No deadline"}
                    </p>
                  </div>
                  <Chip size="sm" variant="soft" color={x.status === "open" ? "warning" : "accent"}>
                    {x.status === "open" ? "Not started" : "In progress"}
                  </Chip>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted">No open requests.</p>
          )}
        </div>
      )}
    </SectionCard>
  );
}

/** Remediation tasks past their due date. */
export function OverdueTasksCard({ orgId }: { orgId: string }) {
  const section = useOverviewSection(orgId, "tasks");
  return (
    <SectionCard title="Overdue remediation" description="Tasks past their due date" section={section}>
      {(t) =>
        t.overdue === 0 ? (
          <p className="text-sm text-muted">Nothing overdue.</p>
        ) : (
          <div className="flex flex-col gap-4">
            <Stat value={plus(t.overdue, t.capped)} label="overdue tasks" tone="danger" />
            <ul className="flex flex-col divide-y divide-separator">
              {t.items.map((x) => (
                <li key={x.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                  <div className="min-w-0">
                    <Link
                      to="/remediation/$taskId"
                      params={{ taskId: x.id }}
                      className="block truncate font-medium hover:underline"
                    >
                      {x.title}
                    </Link>
                    {x.dueDate ? (
                      <p className="text-xs text-danger">Due {formatDate(x.dueDate)}</p>
                    ) : null}
                  </div>
                  <Chip size="sm" variant="soft" color={PRIORITY_TONE[x.priority]}>
                    {x.priority}
                  </Chip>
                </li>
              ))}
            </ul>
          </div>
        )
      }
    </SectionCard>
  );
}

/** Applicable controls not met yet, worst first: what to work on next. */
export function BacklogCard({ orgId }: { orgId: string }) {
  const section = useOverviewSection(orgId, "backlog");
  return (
    <SectionCard
      title="Next controls to evidence"
      description="Applicable controls not met yet, worst first"
      section={section}
    >
      {(b) =>
        b.total === 0 ? (
          <p className="text-sm text-muted">Every applicable control is met.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-separator">
            {b.items.map((c) => (
              <li
                key={`${c.framework}:${c.code}`}
                className="flex items-center justify-between gap-3 py-2.5 text-sm"
              >
                <div className="min-w-0">
                  {c.framework === "DPDPA_2023" || c.framework === "AIGIS_BASELINE" ? (
                    <Link
                      to="/controls/$framework/$code"
                      params={{ framework: c.framework, code: c.code }}
                      className="block truncate font-medium hover:underline"
                    >
                      {c.title}
                    </Link>
                  ) : (
                    <p className="truncate font-medium">{c.title}</p>
                  )}
                  <p className="text-xs text-muted">
                    {c.code}
                    {c.pendingEvidence > 0 ? ` · ${c.pendingEvidence} evidence awaiting review` : ""}
                  </p>
                </div>
                <Chip size="sm" variant="soft" color={c.status === "stale" ? "warning" : "danger"}>
                  {c.status.replaceAll("_", " ")}
                </Chip>
              </li>
            ))}
            {b.total > b.items.length ? (
              <li className="pt-2.5 text-xs text-muted">+{b.total - b.items.length} more</li>
            ) : null}
          </ul>
        )
      }
    </SectionCard>
  );
}
