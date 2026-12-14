import { useSuspenseQuery } from "@tanstack/react-query";
import { KeyValue, StatusChip, TextBlock } from "../../../components/data/index.tsx";
import { Card } from "../../../components/ui/index.ts";
import { formatDateTime, humanize } from "../../../lib/formatters/index.ts";
import { relativeTo } from "../../../lib/time.ts";
import { rightsQueryOptions } from "../../../queries/rights/index.ts";
import { useCan } from "../../auth/hooks/use-can.ts";
import { useAuthUserId } from "../../auth/hooks/use-session.ts";
import { CHANNEL_LABEL, RIGHTS_STATUS_LABEL, RIGHTS_STATUS_TONES, RIGHTS_TYPE_LABEL } from "../constants/index.ts";
import { rightsActions } from "../utils/actions.ts";
import {
  AccessPackAction,
  AssignControls,
  CorrectionAction,
  EraseAction,
  LinkPrincipalForm,
  MoveButtons,
  NominationAction,
  NoteForm,
} from "./rights-work.tsx";

export function RightsDetailView({ orgId, requestId }: { orgId: string; requestId: string }) {
  const { data } = useSuspenseQuery(rightsQueryOptions(orgId, requestId));
  const { request: r, events, generatedAt: now } = data;
  const canWrite = useCan("data.write");
  const canApprove = useCan("data.approve");
  const meId = useAuthUserId();
  const actions = rightsActions(
    { status: r.status, type: r.type, principalLinked: r.principalId !== null },
    { canWrite, canApprove },
  );
  const active = r.status === "open" || r.status === "in_progress";

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-muted">{r.reference}</span>
          <StatusChip status={r.status} tones={RIGHTS_STATUS_TONES} label={RIGHTS_STATUS_LABEL[r.status]} />
        </div>
        <h1 className="text-2xl font-semibold tracking-tight">{RIGHTS_TYPE_LABEL[r.type]}</h1>
        {r.dueAt && active ? (
          <p className={r.overdue ? "text-sm text-danger" : "text-sm text-muted"}>
            Response {r.overdue ? "overdue, was due" : "due"} {relativeTo(r.dueAt, now)} ({formatDateTime(r.dueAt)})
          </p>
        ) : null}
        {active && canWrite && meId ? (
          <AssignControls orgId={orgId} requestId={r.id} assigneeUserId={r.assigneeUserId} meId={meId} />
        ) : null}
        <MoveButtons orgId={orgId} requestId={r.id} actions={actions} />
      </header>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <Card.Header>
            <Card.Title>Requester</Card.Title>
            <Card.Description>Personal data: use only to handle this request.</Card.Description>
          </Card.Header>
          <Card.Content>
            <KeyValue
              items={[
                ["Name", r.requesterName],
                ["Email", r.requesterEmail],
                ["Identifier", r.identifier],
                ["Channel", CHANNEL_LABEL[r.channel] ?? r.channel],
                ["Verified", r.verifiedAt ? `${formatDateTime(r.verifiedAt)} (${humanize(r.verificationMethod ?? "")})` : null],
                ["Data Principal", r.principalId ? <code key="p" className="text-xs">{r.principalId}</code> : null],
                ["Details", <TextBlock key="d" text={r.details} />],
                ...(r.responseText ? [["Response sent", <TextBlock key="t" text={r.responseText} />] as const] : []),
              ]}
            />
          </Card.Content>
        </Card>

        <Card>
          <Card.Header>
            <Card.Title>Work</Card.Title>
          </Card.Header>
          <Card.Content className="flex flex-col gap-5">
            {active && canWrite && !r.principalId ? <LinkPrincipalForm orgId={orgId} requestId={r.id} /> : null}
            {actions.includes("accessPack") ? (
              <AccessPackAction orgId={orgId} requestId={r.id} existingArtifactId={r.responseArtifactId} />
            ) : null}
            {actions.includes("erase") ? <EraseAction orgId={orgId} requestId={r.id} /> : null}
            {actions.includes("correct") ? <CorrectionAction orgId={orgId} requestId={r.id} /> : null}
            {actions.includes("nominate") && r.principalId ? (
              <NominationAction orgId={orgId} requestId={r.id} principalId={r.principalId} />
            ) : null}
            {canWrite ? <NoteForm orgId={orgId} requestId={r.id} /> : null}
            {!active ? <p className="text-sm text-muted">This request is closed.</p> : null}
          </Card.Content>
        </Card>
      </div>

      <Card>
        <Card.Header>
          <Card.Title>History</Card.Title>
        </Card.Header>
        <Card.Content>
          <ol className="flex flex-col gap-3 text-sm">
            {events.map((e, i) => (
              <li key={`${e.createdAt}-${i}`}>
                <span className="font-medium">
                  {e.toStatus && e.fromStatus !== e.toStatus
                    ? `${RIGHTS_STATUS_LABEL[e.toStatus] ?? humanize(e.toStatus)}`
                    : humanize(e.event)}
                </span>
                <span className="block text-xs text-muted">{formatDateTime(e.createdAt)}</span>
                {e.note ? <TextBlock text={e.note} className="text-muted" /> : null}
              </li>
            ))}
          </ol>
        </Card.Content>
      </Card>
    </div>
  );
}
