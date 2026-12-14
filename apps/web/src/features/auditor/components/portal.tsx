import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { Link, useRouter } from "@tanstack/react-router";
import { useState } from "react";
import { DataTable, KeyValue, StatusChip, TextBlock } from "../../../components/data/index.tsx";
import { fd, Section } from "../../../components/data/fields.tsx";
import { FormMessage } from "../../../components/feedback/index.tsx";
import { Button, Form, Input, Label, TextField, linkClass } from "../../../components/ui/index.ts";
import { tokenFromHash } from "../../../lib/api-links.ts";
import { toErrorMessage } from "../../../lib/errors/index.ts";
import { formatDate, formatDateTime, humanize } from "../../../lib/formatters/index.ts";
import { auditorRequestLinkMutation, auditorSignInMutation, auditorSignOutMutation } from "../../../mutations/auditor/index.ts";
import { auditorSessionQueryOptions, auditorViewQueryOptions } from "../../../queries/auditor/index.ts";
import { portalView, ROOM_SCOPE_LABEL, roomScopesOf, type PortalSearch, type PortalView } from "../utils/auditor.ts";

const LEVEL_TONES = { low: "default", medium: "warning", high: "danger", critical: "danger" } as const;
const STATUS_TONES = { met: "success", not_met: "danger", stale: "warning", not_determined: "default" } as const;

/** Signed out: exchange the emailed link (read from the URL fragment on press) or ask for a new one. */
export function AuditorSignIn() {
  const router = useRouter();
  const signIn = useMutation(auditorSignInMutation());
  const [problem, setProblem] = useState<string | null>(null);
  return (
    <div className="flex flex-col gap-5">
      <Section title="Open the room">
        <div className="flex flex-col gap-3 text-sm">
          <p className="text-muted">Use the link from your invitation email. Each link works once.</p>
          <FormMessage error={problem ?? (signIn.isError ? toErrorMessage(signIn.error) : null)} />
          <Button
            variant="primary"
            className="self-start"
            isPending={signIn.isPending}
            onPress={() => {
              const token = tokenFromHash(window.location.hash);
              // The token leaves the address bar at once (history, screenshots, Referer).
              window.history.replaceState(null, "", window.location.pathname);
              if (!token) return setProblem("No sign-in link found. Open the link from your email, or ask for a new one below.");
              setProblem(null);
              signIn.mutate(token, { onSuccess: () => void router.invalidate() });
            }}
          >
            Sign in with my link
          </Button>
        </div>
      </Section>
      <RequestLink />
    </div>
  );
}

function RequestLink() {
  const request = useMutation(auditorRequestLinkMutation());
  return (
    <Section title="Need a new link?">
      <Form
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          request.mutate({ roomId: fd(f, "roomId"), email: fd(f, "email") });
        }}
        className="flex flex-col gap-3"
      >
        <FormMessage
          error={request.isError ? toErrorMessage(request.error) : null}
          success={request.isSuccess ? "If your access is open, a new link is on its way." : null}
        />
        <TextField name="roomId" isRequired fullWidth>
          <Label>Room ID (from the organization)</Label>
          <Input maxLength={36} />
        </TextField>
        <TextField name="email" type="email" isRequired fullWidth>
          <Label>Your email</Label>
          <Input maxLength={254} />
        </TextField>
        <Button type="submit" variant="outline" className="self-start" isPending={request.isPending}>
          Email me a link
        </Button>
      </Form>
    </Section>
  );
}

export function AuditorRoomHeader() {
  const { data: room } = useSuspenseQuery(auditorSessionQueryOptions());
  const router = useRouter();
  const signOut = useMutation(auditorSignOutMutation());
  if (!room) return null;
  return (
    <header className="flex flex-col gap-3">
      <p className="text-sm text-muted">
        {room.organization} · read-only auditor room · closes {formatDate(room.closesAt)}
      </p>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">{room.name}</h1>
        <Button size="sm" variant="ghost" isPending={signOut.isPending} onPress={() => signOut.mutate(undefined, { onSuccess: () => void router.invalidate() })}>
          Sign out ({room.auditor})
        </Button>
      </div>
      <nav aria-label="Areas" className="flex flex-wrap gap-2 text-sm">
        {roomScopesOf(room.scopes).map((s) => (
          <Link key={s} to="/auditor" search={{ view: s }} className={linkClass} activeOptions={{ includeSearch: true }} activeProps={{ className: "font-semibold" }}>
            {ROOM_SCOPE_LABEL[s]}
          </Link>
        ))}
      </nav>
      <p className="text-xs text-muted">Every page you open is logged for the organization.</p>
    </header>
  );
}

export function AuditorArea({ search }: { search: PortalSearch }) {
  const { data: room } = useSuspenseQuery(auditorSessionQueryOptions());
  const view = room ? portalView(search, room.scopes) : null;
  if (!room) return <AuditorSignIn />;
  if (!view) return <p className="text-sm text-muted">Nothing is shared in this room.</p>;
  return <AreaView view={view} />;
}

function AreaView({ view }: { view: PortalView }) {
  const { data } = useSuspenseQuery(auditorViewQueryOptions(view));
  if (!data) return <p className="text-sm text-muted">Your session ended. Reload to sign in again.</p>;
  switch (data.view) {
    case "controls":
      return (
        <DataTable
          rows={data.rows}
          rowKey={(c) => `${c.framework}:${c.code}`}
          caption="Controls"
          empty="No controls"
          columns={[
            {
              key: "c",
              header: "Control",
              cell: (c) => (
                <Link to="/auditor" search={{ view: "controls", framework: c.framework as "DPDPA_2023" | "AIGIS_BASELINE", code: c.code }} className="font-medium hover:underline">
                  {c.code}
                  <span className="block text-xs font-normal text-muted">{c.title}</span>
                </Link>
              ),
            },
            { key: "s", header: "Status", cell: (c) => (c.applicable ? <StatusChip status={c.status} tones={STATUS_TONES} /> : "Not applicable") },
            { key: "e", header: "Evidence (current / pending / expired)", cell: (c) => `${c.evidence.current} / ${c.evidence.pending} / ${c.evidence.expired}` },
            { key: "r", header: "Next review", cell: (c) => (c.nextReviewAt ? <span className={c.reviewOverdue ? "text-danger" : undefined}>{formatDate(c.nextReviewAt)}</span> : "—") },
          ]}
        />
      );
    case "control": {
      const c = data.detail.control;
      return (
        <div className="flex flex-col gap-4">
          <Link to="/auditor" search={{ view: "controls" }} className={`${linkClass} text-sm`}>
            ← Controls
          </Link>
          <Section title={`${c.code} · ${c.title}`}>
            <KeyValue
              items={[
                ["Objective", <TextBlock key="o" text={c.objective} />],
                ["Status", <StatusChip key="s" status={c.status} tones={STATUS_TONES} />],
                ["Automatic check", c.automaticCheck ? `${humanize(c.automaticCheck.result)} — ${c.automaticCheck.reason}` : null],
                ["Last reviewed", c.lastReviewedAt ? formatDate(c.lastReviewedAt) : null],
              ]}
            />
          </Section>
          <Section title="Evidence">
            <ul className="flex flex-col gap-2 text-sm">
              {data.detail.evidence.length === 0 ? <li className="text-muted">None.</li> : null}
              {data.detail.evidence.map((e, i) => (
                <li key={`${e.title}-${i}`}>
                  <StatusChip status={e.status} tones={{ accepted: "success", pending: "warning", rejected: "danger" }} /> <span className="font-medium">{e.title}</span>{" "}
                  <span className="text-xs text-muted">
                    {humanize(e.kind)} · valid until {formatDate(e.validUntil)}
                    {e.hasFile ? " · file held by the organization" : ""}
                  </span>
                  {e.url ? (
                    <a href={e.url} target="_blank" rel="noopener noreferrer" className={`${linkClass} ml-2 text-xs`}>
                      Link
                    </a>
                  ) : null}
                  {e.description ? <TextBlock text={e.description} className="text-xs text-muted" /> : null}
                </li>
              ))}
            </ul>
          </Section>
        </div>
      );
    }
    case "policies":
      return (
        <ul className="flex flex-col gap-2 text-sm">
          {data.rows.length === 0 ? <li className="text-muted">No policies.</li> : null}
          {data.rows.map((p) => (
            <li key={p.policyId}>
              {p.current ? (
                <Link to="/auditor" search={{ view: "policies", policyId: p.policyId, versionId: p.current.versionId }} className="font-medium hover:underline">
                  {p.title}
                </Link>
              ) : (
                <span className="font-medium">{p.title}</span>
              )}{" "}
              <span className="text-xs text-muted">{p.current ? `v${p.current.version}${p.current.approvedAt ? ` · approved ${formatDate(p.current.approvedAt)}` : ""}` : "no approved version"}</span>
            </li>
          ))}
        </ul>
      );
    case "policy":
      return (
        <div className="flex flex-col gap-3">
          <Link to="/auditor" search={{ view: "policies" }} className={`${linkClass} text-sm`}>
            ← Policies
          </Link>
          <p className="text-sm text-muted">
            Version {data.detail.version} · {humanize(data.detail.status)}
            {data.detail.approvedAt ? ` · approved ${formatDate(data.detail.approvedAt)}` : ""}
          </p>
          <TextBlock text={data.detail.body} className="text-sm" />
        </div>
      );
    case "risks":
      return (
        <DataTable
          rows={data.rows}
          rowKey={(r) => r.id}
          caption="Risks"
          empty="No risks"
          columns={[
            {
              key: "t",
              header: "Risk",
              cell: (r) => (
                <Link to="/auditor" search={{ view: "risks", riskId: r.id }} className="font-medium hover:underline">
                  <span className="text-xs text-muted">{r.ref} </span>
                  {r.title}
                </Link>
              ),
            },
            { key: "i", header: "Inherent", cell: (r) => <StatusChip status={r.inherentLevel} tones={LEVEL_TONES} label={`${humanize(r.inherentLevel)} · ${r.inherentScore}`} /> },
            { key: "r", header: "Residual", cell: (r) => <StatusChip status={r.residualLevel} tones={LEVEL_TONES} label={`${humanize(r.residualLevel)} · ${r.residualScore}`} /> },
            { key: "s", header: "Status", cell: (r) => humanize(r.status) },
          ]}
        />
      );
    case "risk": {
      const r = data.detail.risk;
      return (
        <div className="flex flex-col gap-4">
          <Link to="/auditor" search={{ view: "risks" }} className={`${linkClass} text-sm`}>
            ← Risks
          </Link>
          <Section title={`${r.ref} · ${r.title}`}>
            <KeyValue
              items={[
                ["Description", <TextBlock key="d" text={r.description} />],
                ["Category", humanize(r.category)],
                ["Inherent / residual", `${humanize(r.inherentLevel)} (${r.inherentScore}) → ${humanize(r.residualLevel)} (${r.residualScore})`],
                ["Treatment", humanize(r.treatment)],
                ["Status", `${humanize(r.status)}${r.acceptedUntil ? ` until ${formatDate(r.acceptedUntil)}` : ""}`],
                ["Next review", formatDate(r.nextReviewAt)],
                ["Controls", data.detail.controls.map((c) => `${c.controlCode}${c.status ? ` (${humanize(c.status)})` : ""}`).join(", ") || null],
                ["Treatment tasks", data.detail.tasks.map((t) => `${t.title} — ${humanize(t.status)}`).join("; ") || null],
              ]}
            />
          </Section>
          <Section title="History">
            <ul className="flex flex-col gap-1 text-sm">
              {data.detail.history.map((h, i) => (
                <li key={`${h.at}-${i}`}>
                  {formatDateTime(h.at)} · {humanize(h.kind.replaceAll(".", " "))}
                </li>
              ))}
            </ul>
          </Section>
        </div>
      );
    }
    case "audit_log":
      return (
        <div className="flex flex-col gap-3">
          <FormMessage
            error={data.verify.valid ? null : `Hash chain broken at entry ${data.verify.brokenAtSeq ?? "?"}`}
            success={data.verify.valid ? `Hash chain verified over ${data.verify.entries} entries` : null}
          />
          <DataTable
            rows={data.rows}
            rowKey={(e) => String(e.seq)}
            caption="Audit trail"
            empty="No entries"
            columns={[
              { key: "seq", header: "#", cell: (e) => e.seq },
              { key: "at", header: "When", cell: (e) => formatDateTime(e.occurredAt) },
              { key: "action", header: "Action", cell: (e) => e.action },
              { key: "entity", header: "Entity", cell: (e) => humanize(e.entityType) },
              { key: "payload", header: "Details", cell: (e) => <code className="line-clamp-2 break-all text-xs">{e.payload}</code> },
            ]}
          />
        </div>
      );
    case "training":
      return (
        <DataTable
          rows={data.rows}
          rowKey={(t) => t.title}
          caption="Training"
          empty="No courses"
          columns={[
            { key: "t", header: "Course", cell: (t) => t.title },
            { key: "c", header: "Completed", cell: (t) => t.completed },
            { key: "o", header: "Open", cell: (t) => t.open },
            { key: "d", header: "Overdue", cell: (t) => <span className={t.overdue ? "text-danger" : undefined}>{t.overdue}</span> },
          ]}
        />
      );
    case "access_reviews":
      return (
        <DataTable
          rows={data.rows}
          rowKey={(r) => r.startedAt}
          caption="Access reviews"
          empty="No reviews"
          columns={[
            { key: "s", header: "Started", cell: (r) => formatDate(r.startedAt) },
            { key: "st", header: "Status", cell: (r) => humanize(r.status) },
            { key: "d", header: "Due", cell: (r) => formatDate(r.dueDate) },
            { key: "c", header: "Completed", cell: (r) => (r.completedAt ? formatDate(r.completedAt) : "—") },
          ]}
        />
      );
  }
}
