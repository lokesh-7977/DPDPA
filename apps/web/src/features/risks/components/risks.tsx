import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { Link, useNavigate, useRouter } from "@tanstack/react-router";
import { useState } from "react";
import { ConfirmButton, DataTable, FormModal, KeyValue, Pager, StatusChip, TextBlock, type Column } from "../../../components/data/index.tsx";
import { EnumSelect, fd, fdMember, fdOrNull, MemberName, MemberSelect, Section } from "../../../components/data/fields.tsx";
import { FilterCheck, FilterSelect } from "../../../components/data/filter-select.tsx";
import { FormMessage } from "../../../components/feedback/index.tsx";
import { Button, Description, Form, Input, Label, Tabs, TextArea, TextField } from "../../../components/ui/index.ts";
import { toErrorMessage } from "../../../lib/errors/index.ts";
import { formatDate, formatDateTime, humanize } from "../../../lib/formatters/index.ts";
import { relativeTo } from "../../../lib/time.ts";
import {
  acceptRiskMutation,
  addRiskTaskMutation,
  createRiskMutation,
  moveRiskMutation,
  setRiskControlsMutation,
  updateRiskMutation,
} from "../../../mutations/risks/index.ts";
import { riskListQueryOptions, riskQueryOptions } from "../../../queries/risks/index.ts";
import type { listRisks } from "../../../server/functions/risks/index.ts";
import { useCan } from "../../auth/hooks/use-can.ts";
import type { RiskListSearch } from "../schemas.ts";
import {
  acceptanceProblem,
  HEATMAP_BASES,
  heatmapGrid,
  isoDay,
  LEVEL_TONES,
  maxAcceptanceDay,
  parseControlRefs,
  REGISTER_STATUS_TONES,
  REGISTER_STATUSES,
  RISK_CATEGORIES,
  RISK_LEVELS,
  RISK_TREATMENTS,
  riskActions,
  scoresProblem,
  type RiskLevel,
} from "../utils/risks.ts";

type RiskRow = Awaited<ReturnType<typeof listRisks>>["rows"][number];
const SCALE = ["1", "2", "3", "4", "5"] as const;
const CELL_CLASS: Record<RiskLevel, string> = {
  low: "bg-surface-secondary",
  medium: "bg-warning/20",
  high: "bg-danger/20",
  critical: "bg-danger/40",
};

export function RiskFilters({ search }: { search: RiskListSearch }) {
  const navigate = useNavigate({ from: "/risks/" });
  const set = (patch: Partial<RiskListSearch>) => navigate({ search: (p) => ({ ...p, ...patch, offset: 0 }), replace: true });
  return (
    <div className="flex flex-wrap items-end gap-4">
      <FilterSelect label="Status" value={search.status} options={REGISTER_STATUSES} onChange={(status) => set({ status })} />
      <FilterSelect label="Category" value={search.category} options={RISK_CATEGORIES} onChange={(category) => set({ category })} />
      <FilterSelect label="Residual level" value={search.level} options={RISK_LEVELS} onChange={(level) => set({ level })} />
      <FilterCheck label="Review overdue" value={search.reviewOverdue} onChange={(reviewOverdue) => set({ reviewOverdue })} />
    </div>
  );
}

/** 5×5 grid of open + accepted risks; basis lives in the URL. */
export function RiskHeatmap({ orgId, search }: { orgId: string; search: RiskListSearch }) {
  const { data } = useSuspenseQuery(riskListQueryOptions(orgId, search));
  const navigate = useNavigate({ from: "/risks/" });
  const grid = heatmapGrid(data.heatmap.cells);
  return (
    <Section
      title="Heat map"
      actions={
        <Tabs selectedKey={search.basis} onSelectionChange={(k) => navigate({ search: (p) => ({ ...p, basis: k === "inherent" ? "inherent" : "residual" }), replace: true })}>
          <Tabs.ListContainer>
            <Tabs.List aria-label="Basis">
              {HEATMAP_BASES.map((b) => (
                <Tabs.Tab key={b} id={b}>
                  {humanize(b)}
                  <Tabs.Indicator />
                </Tabs.Tab>
              ))}
            </Tabs.List>
          </Tabs.ListContainer>
        </Tabs>
      }
    >
      <div className="flex gap-3">
        <div className="flex items-center text-xs text-muted [writing-mode:vertical-rl] rotate-180">Likelihood →</div>
        <div className="flex-1">
          <table className="w-full table-fixed border-separate border-spacing-1 text-sm" aria-label={`Risk heat map, ${data.heatmap.basis}`}>
            <tbody>
              {grid.map((row) => (
                <tr key={row[0]!.likelihood}>
                  <th scope="row" className="w-6 text-xs font-normal text-muted">
                    {row[0]!.likelihood}
                  </th>
                  {row.map((c) => (
                    <td
                      key={c.impact}
                      className={`h-12 rounded-md text-center font-medium ${CELL_CLASS[c.level]}`}
                      aria-label={`Likelihood ${c.likelihood}, impact ${c.impact}: ${c.count} risks`}
                    >
                      {c.count || ""}
                    </td>
                  ))}
                </tr>
              ))}
              <tr>
                <td />
                {SCALE.map((i) => (
                  <th key={i} scope="col" className="text-xs font-normal text-muted">
                    {i}
                  </th>
                ))}
              </tr>
            </tbody>
          </table>
          <p className="mt-1 text-center text-xs text-muted">Impact →</p>
        </div>
      </div>
      <p className="mt-3 flex flex-wrap gap-2 text-xs">
        {RISK_LEVELS.map((l) => (
          <StatusChip key={l} status={l} tones={LEVEL_TONES} label={`${humanize(l)}: ${data.heatmap.byLevel[l] ?? 0}`} />
        ))}
      </p>
    </Section>
  );
}

export function RiskTable({ orgId, search }: { orgId: string; search: RiskListSearch }) {
  const { data } = useSuspenseQuery(riskListQueryOptions(orgId, search));
  const columns: Column<RiskRow>[] = [
    {
      key: "title",
      header: "Risk",
      cell: (r) => (
        <Link to="/risks/$riskId" params={{ riskId: r.id }} className="font-medium hover:underline">
          <span className="text-xs text-muted">{r.ref} </span>
          {r.title}
        </Link>
      ),
    },
    { key: "cat", header: "Category", cell: (r) => humanize(r.category) },
    { key: "inh", header: "Inherent", cell: (r) => <StatusChip status={r.inherentLevel} tones={LEVEL_TONES} label={`${humanize(r.inherentLevel)} · ${r.inherentScore}`} /> },
    { key: "res", header: "Residual", cell: (r) => <StatusChip status={r.residualLevel} tones={LEVEL_TONES} label={`${humanize(r.residualLevel)} · ${r.residualScore}`} /> },
    { key: "status", header: "Status", cell: (r) => <StatusChip status={r.status} tones={REGISTER_STATUS_TONES} /> },
    { key: "owner", header: "Owner", cell: (r) => <MemberName orgId={orgId} userId={r.ownerUserId} /> },
    {
      key: "review",
      header: "Next review",
      cell: (r) => <span className={r.reviewOverdue ? "text-danger" : undefined}>{relativeTo(r.nextReviewAt, data.now)}</span>,
    },
  ];
  return (
    <div className="flex flex-col gap-3">
      <DataTable rows={data.rows} columns={columns} rowKey={(r) => r.id} empty="No risks match" caption="Risk register" />
      <Pager
        limit={search.limit}
        offset={search.offset}
        hasMore={data.rows.length === search.limit}
        linkProps={(offset) => ({ to: "/risks", search: { ...search, offset } })}
      />
    </div>
  );
}

type RiskFormValues = {
  title: string;
  description: string | null;
  category: (typeof RISK_CATEGORIES)[number];
  ownerUserId: string | null;
  reviewEveryDays: number;
  treatment: (typeof RISK_TREATMENTS)[number];
  inherentLikelihood: number;
  inherentImpact: number;
  residualLikelihood: number;
  residualImpact: number;
};

function readRiskForm(f: FormData): { values: RiskFormValues; errors: Record<string, string> } {
  const n = (k: string) => Number(fd(f, k));
  const values: RiskFormValues = {
    title: fd(f, "title"),
    description: fdOrNull(f, "description"),
    category: fd(f, "category") as RiskFormValues["category"],
    ownerUserId: fdMember(f, "ownerUserId"),
    reviewEveryDays: n("reviewEveryDays") || 90,
    treatment: fd(f, "treatment") as RiskFormValues["treatment"],
    inherentLikelihood: n("inherentLikelihood"),
    inherentImpact: n("inherentImpact"),
    residualLikelihood: n("residualLikelihood"),
    residualImpact: n("residualImpact"),
  };
  const errors: Record<string, string> = {};
  if (!values.title) errors.title = "Enter a title";
  if (values.reviewEveryDays < 7 || values.reviewEveryDays > 730) errors.reviewEveryDays = "7–730 days";
  const scores = scoresProblem(values);
  if (scores) errors.residualImpact = scores;
  return { values, errors };
}

function RiskFields({ orgId, initial }: { orgId: string; initial?: Partial<RiskFormValues> }) {
  return (
    <>
      <TextField name="title" isRequired defaultValue={initial?.title} fullWidth>
        <Label>Title</Label>
        <Input maxLength={200} />
      </TextField>
      <TextField name="description" defaultValue={initial?.description ?? ""} fullWidth>
        <Label>Description</Label>
        <TextArea rows={3} maxLength={5000} />
      </TextField>
      <div className="grid gap-3 sm:grid-cols-2">
        <EnumSelect name="category" label="Category" options={RISK_CATEGORIES} defaultValue={initial?.category} />
        <EnumSelect name="treatment" label="Treatment" options={RISK_TREATMENTS} defaultValue={initial?.treatment ?? "mitigate"} />
        <MemberSelect orgId={orgId} name="ownerUserId" label="Owner" defaultValue={initial?.ownerUserId} />
        <TextField name="reviewEveryDays" type="number" defaultValue={String(initial?.reviewEveryDays ?? 90)} fullWidth>
          <Label>Review every (days)</Label>
          <Input min={7} max={730} />
        </TextField>
      </div>
      <fieldset className="grid gap-3 sm:grid-cols-2">
        <legend className="mb-1 text-sm font-medium">Scores (1–5)</legend>
        <EnumSelect name="inherentLikelihood" label="Inherent likelihood" options={SCALE} defaultValue={String(initial?.inherentLikelihood ?? 3)} />
        <EnumSelect name="inherentImpact" label="Inherent impact" options={SCALE} defaultValue={String(initial?.inherentImpact ?? 3)} />
        <EnumSelect name="residualLikelihood" label="Residual likelihood" options={SCALE} defaultValue={String(initial?.residualLikelihood ?? 2)} />
        <EnumSelect name="residualImpact" label="Residual impact" options={SCALE} defaultValue={String(initial?.residualImpact ?? 3)} />
      </fieldset>
    </>
  );
}

export function CreateRiskButton({ orgId }: { orgId: string }) {
  const router = useRouter();
  const create = useMutation(createRiskMutation(orgId));
  const [problem, setProblem] = useState<string | null>(null);
  if (!useCan("data.write")) return null;
  return (
    <FormModal title="New risk" triggerLabel="New risk">
      {(close) => (
        <Form
          onSubmit={(e) => {
            e.preventDefault();
            const { values, errors } = readRiskForm(new FormData(e.currentTarget));
            const first = Object.values(errors)[0] ?? null;
            setProblem(first);
            if (first) return;
            create.mutate(values, {
              onSuccess: ({ id }) => {
                close();
                void router.navigate({ to: "/risks/$riskId", params: { riskId: id } });
              },
            });
          }}
          className="flex flex-col gap-3 pb-2"
        >
          <FormMessage error={problem ?? (create.isError ? toErrorMessage(create.error) : null)} />
          <RiskFields orgId={orgId} />
          <Button type="submit" variant="primary" isPending={create.isPending}>
            Create
          </Button>
        </Form>
      )}
    </FormModal>
  );
}

export function RiskView({ orgId, riskId }: { orgId: string; riskId: string }) {
  const { data } = useSuspenseQuery(riskQueryOptions(orgId, riskId));
  const r = data.risk;
  const actions = riskActions(r.status, r.residualLevel, {
    canWrite: useCan("data.write"),
    canApprove: useCan("data.approve"),
    isAdmin: useCan("org.manage"),
  });
  const move = useMutation(moveRiskMutation(orgId, riskId));
  const accept = useMutation(acceptRiskMutation(orgId, riskId));
  const [editing, setEditing] = useState(false);

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-2">
        <p className="text-sm text-muted">
          {r.ref} · {humanize(r.category)}
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">{r.title}</h1>
          <StatusChip status={r.status} tones={REGISTER_STATUS_TONES} />
          {r.reviewOverdue ? <StatusChip status="overdue" tones={{ overdue: "danger" }} label="Review overdue" /> : null}
        </div>
        <FormMessage error={move.isError ? toErrorMessage(move.error) : accept.isError ? toErrorMessage(accept.error) : null} />
        <div className="flex flex-wrap gap-2">
          {actions.includes("edit") && !editing ? (
            <Button size="sm" variant="outline" onPress={() => setEditing(true)}>
              Edit / re-score
            </Button>
          ) : null}
          {actions.includes("review") ? (
            <Button size="sm" variant="outline" isPending={move.isPending} onPress={() => move.mutate("review")}>
              Record review
            </Button>
          ) : null}
          {actions.includes("accept") ? (
            <FormModal title="Accept residual risk" triggerLabel="Accept risk" triggerVariant="outline">
              {(close) => <AcceptForm now={data.now} isPending={accept.isPending} onSubmit={(v) => accept.mutate(v, { onSuccess: close })} />}
            </FormModal>
          ) : null}
          {actions.includes("close") ? <ConfirmButton label="Close" confirmLabel="Close risk" variant="primary" isPending={move.isPending} onConfirm={() => move.mutate("close")} /> : null}
          {actions.includes("reopen") ? (
            <Button size="sm" variant="ghost" isPending={move.isPending} onPress={() => move.mutate("reopen")}>
              Reopen
            </Button>
          ) : null}
        </div>
      </header>

      {editing ? (
        <RiskEditForm orgId={orgId} riskId={riskId} risk={r} onDone={() => setEditing(false)} />
      ) : (
        <Section title="Assessment">
          <KeyValue
            items={[
              ["Description", <TextBlock key="d" text={r.description} />],
              ["Owner", <MemberName key="o" orgId={orgId} userId={r.ownerUserId} />],
              ["Inherent", <StatusChip key="i" status={r.inherentLevel} tones={LEVEL_TONES} label={`${humanize(r.inherentLevel)} · L${r.inherentLikelihood} × I${r.inherentImpact}`} />],
              ["Residual", <StatusChip key="r" status={r.residualLevel} tones={LEVEL_TONES} label={`${humanize(r.residualLevel)} · L${r.residualLikelihood} × I${r.residualImpact}`} />],
              ["Treatment", humanize(r.treatment)],
              ["Review", `Every ${r.reviewEveryDays} days · next ${formatDate(r.nextReviewAt)}${r.lastReviewedAt ? ` · last ${formatDate(r.lastReviewedAt)}` : ""}`],
              [
                "Acceptance",
                r.acceptance ? (
                  <span key="a">
                    Until {formatDate(r.acceptance.acceptedUntil)}
                    {r.acceptance.expired ? <span className="text-danger"> (expired)</span> : null} by <MemberName orgId={orgId} userId={r.acceptance.acceptedBy} />
                    <TextBlock text={r.acceptance.justification} className="mt-1 text-muted" />
                  </span>
                ) : null,
              ],
            ]}
          />
        </Section>
      )}

      <RiskControls orgId={orgId} riskId={riskId} controls={data.controls} canEdit={actions.includes("edit")} />

      <Section title="Treatment tasks" actions={actions.includes("task") ? <AddRiskTask orgId={orgId} riskId={riskId} /> : null}>
        {data.tasks.length === 0 ? (
          <p className="text-sm text-muted">No tasks yet.</p>
        ) : (
          <ul className="flex flex-col gap-2 text-sm">
            {data.tasks.map((t) => (
              <li key={t.id} className="flex flex-wrap items-center gap-2">
                <Link to="/remediation/$taskId" params={{ taskId: t.id }} className="font-medium hover:underline">
                  {t.title}
                </Link>
                <span className="text-xs text-muted">
                  {humanize(t.status)} · {humanize(t.priority)}
                  {t.dueDate ? ` · due ${formatDate(t.dueDate)}` : ""}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title="History">
        <ul className="flex flex-col gap-1 text-sm">
          {data.events.map((e, i) => (
            <li key={`${e.createdAt}-${i}`}>
              <span className="text-muted">{formatDateTime(e.createdAt)}</span> · {humanize(e.kind.replaceAll(".", " "))}
              {e.actorUserId ? (
                <>
                  {" "}
                  by <MemberName orgId={orgId} userId={e.actorUserId} />
                </>
              ) : null}
            </li>
          ))}
        </ul>
      </Section>
    </div>
  );
}

type Risk = Awaited<ReturnType<typeof import("../../../server/functions/risks/index.ts").getRisk>>["risk"];

function RiskEditForm({ orgId, riskId, risk, onDone }: { orgId: string; riskId: string; risk: Risk; onDone: () => void }) {
  const update = useMutation(updateRiskMutation(orgId, riskId));
  const [problem, setProblem] = useState<string | null>(null);
  return (
    <Section title="Edit risk">
      <Form
        onSubmit={(e) => {
          e.preventDefault();
          const { values, errors } = readRiskForm(new FormData(e.currentTarget));
          const first = Object.values(errors)[0] ?? null;
          setProblem(first);
          if (!first) update.mutate(values, { onSuccess: onDone });
        }}
        className="flex flex-col gap-3"
      >
        <FormMessage error={problem ?? (update.isError ? toErrorMessage(update.error) : null)} />
        {risk.status === "accepted" ? <p className="text-sm text-warning">Changing the scores withdraws the acceptance.</p> : null}
        <RiskFields
          orgId={orgId}
          initial={{ ...risk, treatment: risk.treatment === "accept" ? "mitigate" : risk.treatment }}
        />
        <div className="flex gap-2">
          <Button type="submit" variant="primary" isPending={update.isPending}>
            Save
          </Button>
          <Button variant="ghost" onPress={onDone}>
            Cancel
          </Button>
        </div>
      </Form>
    </Section>
  );
}

function AcceptForm({ now, isPending, onSubmit }: { now: string; isPending: boolean; onSubmit: (v: { justification: string; acceptedUntil: string }) => void }) {
  const [problem, setProblem] = useState<string | null>(null);
  return (
    <Form
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const justification = fd(f, "justification");
        const acceptedUntil = fd(f, "acceptedUntil");
        const p = !justification ? "Give a justification" : acceptanceProblem(acceptedUntil, isoDay(now));
        setProblem(p);
        if (!p) onSubmit({ justification, acceptedUntil });
      }}
      className="flex flex-col gap-3 pb-2"
    >
      <FormMessage error={problem} />
      <TextField name="justification" isRequired fullWidth>
        <Label>Justification</Label>
        <TextArea rows={3} maxLength={2000} />
      </TextField>
      <TextField name="acceptedUntil" type="date" isRequired fullWidth>
        <Label>Accepted until</Label>
        <Input min={isoDay(now)} max={maxAcceptanceDay(now)} />
        <Description>At most one year.</Description>
      </TextField>
      <Button type="submit" variant="primary" isPending={isPending}>
        Accept
      </Button>
    </Form>
  );
}

function RiskControls({
  orgId,
  riskId,
  controls,
  canEdit,
}: {
  orgId: string;
  riskId: string;
  controls: { framework: string; controlCode: string; title: string | null; status: string | null }[];
  canEdit: boolean;
}) {
  const save = useMutation(setRiskControlsMutation(orgId, riskId));
  return (
    <Section
      title="Controls that reduce this risk"
      actions={
        canEdit ? (
          <FormModal title="Linked controls" triggerLabel="Edit" triggerVariant="outline">
            {(close) => (
              <Form
                onSubmit={(e) => {
                  e.preventDefault();
                  save.mutate(parseControlRefs(fd(new FormData(e.currentTarget), "codes")), { onSuccess: close });
                }}
                className="flex flex-col gap-3 pb-2"
              >
                <FormMessage error={save.isError ? toErrorMessage(save.error) : null} />
                <TextField name="codes" defaultValue={controls.map((c) => c.controlCode).join(", ")} fullWidth>
                  <Label>Control codes</Label>
                  <TextArea rows={3} />
                  <Description>Comma separated, e.g. DPDP-SEC-01, DPDP-CONSENT-02.</Description>
                </TextField>
                <Button type="submit" variant="primary" isPending={save.isPending}>
                  Save
                </Button>
              </Form>
            )}
          </FormModal>
        ) : null
      }
    >
      {controls.length === 0 ? (
        <p className="text-sm text-muted">No controls linked.</p>
      ) : (
        <ul className="flex flex-col gap-2 text-sm">
          {controls.map((c) => (
            <li key={`${c.framework}:${c.controlCode}`} className="flex flex-wrap items-center gap-2">
              <Link
                to="/controls/$framework/$code"
                params={{ framework: c.framework, code: c.controlCode }}
                className="font-medium hover:underline"
              >
                {c.controlCode}
              </Link>
              <span className="text-muted">{c.title}</span>
              {c.status ? <StatusChip status={c.status} tones={{ met: "success", not_met: "danger", stale: "warning" }} /> : null}
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

function AddRiskTask({ orgId, riskId }: { orgId: string; riskId: string }) {
  const add = useMutation(addRiskTaskMutation(orgId, riskId));
  return (
    <FormModal title="Treatment task" triggerLabel="Add task" triggerVariant="outline">
      {(close) => (
        <Form
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            add.mutate(
              {
                title: fd(f, "title"),
                assigneeUserId: fdMember(f, "assigneeUserId"),
                dueDate: fdOrNull(f, "dueDate"),
                priority: fd(f, "priority") as "low" | "medium" | "high" | "critical",
              },
              { onSuccess: close },
            );
          }}
          className="flex flex-col gap-3 pb-2"
        >
          <FormMessage error={add.isError ? toErrorMessage(add.error) : null} />
          <TextField name="title" isRequired fullWidth>
            <Label>Title</Label>
            <Input maxLength={200} />
          </TextField>
          <MemberSelect orgId={orgId} name="assigneeUserId" label="Assignee" />
          <EnumSelect name="priority" label="Priority" options={["low", "medium", "high", "critical"]} defaultValue="medium" />
          <TextField name="dueDate" type="date" fullWidth>
            <Label>Due date</Label>
            <Input />
          </TextField>
          <Button type="submit" variant="primary" isPending={add.isPending}>
            Add
          </Button>
        </Form>
      )}
    </FormModal>
  );
}

