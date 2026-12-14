import { useSuspenseQuery } from "@tanstack/react-query";
import { Suspense } from "react";
import { PagePending } from "../../../components/feedback/index.tsx";
import { StatusChip, TextBlock } from "../../../components/data/index.tsx";
import { Card, Tabs } from "../../../components/ui/index.ts";
import { formatDateTime, humanize } from "../../../lib/formatters/index.ts";
import { hoursLeft, relativeTo } from "../../../lib/time.ts";
import { breachQueryOptions } from "../../../queries/breaches/index.ts";
import { EVENT_LABEL, SEVERITY_TONES, STATUS_TONES } from "../constants/index.ts";
import { BoardPanel } from "./board-panel.tsx";
import { BreachActionsBar } from "./breach-actions-bar.tsx";
import { BreachFacts } from "./breach-facts.tsx";
import { EvidencePanel } from "./evidence-panel.tsx";
import { PrincipalsPanel } from "./principals-panel.tsx";

export function BreachDetailView({ orgId, breachId }: { orgId: string; breachId: string }) {
  const { data } = useSuspenseQuery(breachQueryOptions(orgId, breachId));
  const { breach, events, generatedAt: now } = data;
  const due = breach.boardExtendedUntil ?? breach.boardReportDueAt;
  const frozen = breach.status === "closed" || breach.status === "dismissed";

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-muted">{breach.reference}</span>
          <StatusChip status={breach.severity} tones={SEVERITY_TONES} />
          <StatusChip status={breach.status} tones={STATUS_TONES} />
          {breach.involvesChildren ? <StatusChip status="children" tones={{ children: "danger" }} label="Involves children" /> : null}
        </div>
        <h1 className="text-2xl font-semibold tracking-tight">{breach.title}</h1>
        {!breach.boardReportSentAt && !frozen ? (
          <p className={hoursLeft(due, now) < 24 ? "text-sm text-danger" : "text-sm text-muted"}>
            Board report {breach.boardReportOverdue ? "overdue, was due" : "due"} {relativeTo(due, now)} ({formatDateTime(due)})
          </p>
        ) : null}
        {breach.statusReason ? <TextBlock text={`Reason: ${breach.statusReason}`} className="text-sm text-muted" /> : null}
        <BreachActionsBar
          orgId={orgId}
          breachId={breach.id}
          status={breach.status}
          boardReportSent={breach.boardReportSentAt !== null}
        />
      </header>

      <Tabs aria-label="Breach sections">
        <Tabs.ListContainer>
          <Tabs.List>
            <Tabs.Tab id="facts">Facts<Tabs.Indicator /></Tabs.Tab>
            <Tabs.Tab id="board">Board notices<Tabs.Indicator /></Tabs.Tab>
            <Tabs.Tab id="principals">Affected principals<Tabs.Indicator /></Tabs.Tab>
            <Tabs.Tab id="evidence">Evidence<Tabs.Indicator /></Tabs.Tab>
            <Tabs.Tab id="timeline">Timeline<Tabs.Indicator /></Tabs.Tab>
          </Tabs.List>
        </Tabs.ListContainer>
        <Tabs.Panel id="facts" className="pt-4">
          <BreachFacts orgId={orgId} breach={breach} />
        </Tabs.Panel>
        <Tabs.Panel id="board" className="pt-4">
          <BoardPanel orgId={orgId} detail={data} now={now} />
        </Tabs.Panel>
        <Tabs.Panel id="principals" className="pt-4">
          <Suspense fallback={<PagePending />}>
            <PrincipalsPanel orgId={orgId} breachId={breach.id} frozen={frozen} />
          </Suspense>
        </Tabs.Panel>
        <Tabs.Panel id="evidence" className="pt-4">
          <Suspense fallback={<PagePending />}>
            <EvidencePanel orgId={orgId} breachId={breach.id} />
          </Suspense>
        </Tabs.Panel>
        <Tabs.Panel id="timeline" className="pt-4">
          <Card>
            <Card.Content>
              <ol className="flex flex-col gap-3 text-sm">
                {events.map((e, i) => (
                  <li key={`${e.createdAt}-${i}`} className="flex flex-col">
                    <span className="font-medium">{EVENT_LABEL[e.event] ?? humanize(e.event)}</span>
                    <span className="text-xs text-muted">{formatDateTime(e.createdAt)}</span>
                    {e.note ? <TextBlock text={e.note} className="text-muted" /> : null}
                  </li>
                ))}
              </ol>
            </Card.Content>
          </Card>
        </Tabs.Panel>
      </Tabs>
    </div>
  );
}
