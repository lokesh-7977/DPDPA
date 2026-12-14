import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { Link, useRouter } from "@tanstack/react-router";
import { useState } from "react";
import { ConfirmButton, DataTable, FormModal, KeyValue, StatusChip, TextBlock, type Column } from "../../../components/data/index.tsx";
import { EnumSelect, fd, fdOrNull, NoteForm, Section } from "../../../components/data/fields.tsx";
import { FormMessage } from "../../../components/feedback/index.tsx";
import { Alert, Button, Checkbox, Description, Form, Input, Label, TextArea, TextField } from "../../../components/ui/index.ts";
import { toErrorMessage } from "../../../lib/errors/index.ts";
import { formatDate, formatDateTime, humanize } from "../../../lib/formatters/index.ts";
import {
  createDpiaMutation,
  deleteDpiaRiskMutation,
  moveDpiaMutation,
  saveDpiaRiskMutation,
  updateDpiaMutation,
} from "../../../mutations/risks/index.ts";
import { activitiesQueryOptions } from "../../../queries/ropa/index.ts";
import { dpiaListQueryOptions, dpiaQueryOptions } from "../../../queries/risks/index.ts";
import type { getDpia, listDpias } from "../../../server/functions/risks/index.ts";
import { useCan } from "../../auth/hooks/use-can.ts";
import { DPIA_RISK_STATUSES, DPIA_STATUS_TONES, dpiaActions, LEVEL_TONES } from "../utils/risks.ts";

type DpiaRow = Awaited<ReturnType<typeof listDpias>>["dpias"][number];
type DpiaDetail = Awaited<ReturnType<typeof getDpia>>;
type DpiaRisk = DpiaDetail["risks"][number];
const SCALE = ["1", "2", "3", "4", "5"] as const;
const NONE = "none";

export function SdfStatus({ orgId }: { orgId: string }) {
  const { data } = useSuspenseQuery(dpiaListQueryOptions(orgId));
  const s = data.sdf;
  if (!s.required) return null;
  return (
    <Alert status={s.overdue ? "danger" : "accent"} className="mb-4">
      <Alert.Content>
        <Alert.Title>Annual DPIA (Significant Data Fiduciary, s.10 / r.13)</Alert.Title>
        <Alert.Description>
          {s.lastApprovedAt ? `Last approved ${formatDate(s.lastApprovedAt)}. ` : "No approved annual DPIA yet. "}
          {s.nextDueAt ? `${s.overdue ? "Overdue since" : "Next due"} ${formatDate(s.nextDueAt)}.` : null}
        </Alert.Description>
      </Alert.Content>
    </Alert>
  );
}

export function DpiaTable({ orgId }: { orgId: string }) {
  const { data } = useSuspenseQuery(dpiaListQueryOptions(orgId));
  const columns: Column<DpiaRow>[] = [
    {
      key: "title",
      header: "DPIA",
      cell: (d) => (
        <Link to="/dpia/$dpiaId" params={{ dpiaId: d.id }} className="font-medium hover:underline">
          {d.title}
          {d.isSdfAnnual ? <span className="block text-xs text-muted">Annual SDF assessment</span> : null}
        </Link>
      ),
    },
    { key: "status", header: "Status", cell: (d) => <StatusChip status={d.status} tones={DPIA_STATUS_TONES} /> },
    { key: "period", header: "Period", cell: (d) => (d.periodStart && d.periodEnd ? `${formatDate(d.periodStart)} – ${formatDate(d.periodEnd)}` : "—") },
    { key: "approved", header: "Approved", cell: (d) => (d.approvedAt ? formatDate(d.approvedAt) : "—") },
    { key: "upd", header: "Updated", cell: (d) => formatDate(d.updatedAt) },
  ];
  return <DataTable rows={data.dpias} columns={columns} rowKey={(d) => d.id} empty="No DPIAs yet" caption="DPIAs" />;
}

export function CreateDpiaButton({ orgId }: { orgId: string }) {
  const router = useRouter();
  const create = useMutation(createDpiaMutation(orgId));
  const [annual, setAnnual] = useState(false);
  if (!useCan("data.write")) return null;
  return (
    <FormModal title="New DPIA" triggerLabel="New DPIA">
      {(close) => (
        <Form
          onSubmit={(e) => {
            e.preventDefault();
            const title = fd(new FormData(e.currentTarget), "title");
            if (!title) return;
            create.mutate(
              { title, isSdfAnnual: annual },
              {
                onSuccess: ({ id }) => {
                  close();
                  void router.navigate({ to: "/dpia/$dpiaId", params: { dpiaId: id } });
                },
              },
            );
          }}
          className="flex flex-col gap-3 pb-2"
        >
          <FormMessage error={create.isError ? toErrorMessage(create.error) : null} />
          <TextField name="title" isRequired fullWidth>
            <Label>Title</Label>
            <Input maxLength={200} placeholder="Annual DPIA 2026" />
          </TextField>
          <Checkbox isSelected={annual} onChange={setAnnual}>
            <Checkbox.Control>
              <Checkbox.Indicator />
            </Checkbox.Control>
            <Checkbox.Content>
              <Label>Annual Significant Data Fiduciary assessment</Label>
            </Checkbox.Content>
          </Checkbox>
          <Button type="submit" variant="primary" isPending={create.isPending}>
            Create
          </Button>
        </Form>
      )}
    </FormModal>
  );
}

export function DpiaView({ orgId, dpiaId }: { orgId: string; dpiaId: string }) {
  const { data } = useSuspenseQuery(dpiaQueryOptions(orgId, dpiaId));
  const d = data.dpia;
  const actions = dpiaActions(d.status, { canWrite: useCan("data.write"), canApprove: useCan("data.approve") });
  const editable = actions.includes("edit");
  const move = useMutation(moveDpiaMutation(orgId, dpiaId));
  const [editing, setEditing] = useState(false);
  const blocking = data.issues.filter((i) => i.severity === "blocking");

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-2">
        <p className="text-sm text-muted">
          v{d.latestVersionNo}
          {d.isSdfAnnual ? " · Annual SDF assessment" : ""}
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">{d.title}</h1>
          <StatusChip status={d.status} tones={DPIA_STATUS_TONES} />
          {data.overallRisk ? <StatusChip status={data.overallRisk} tones={LEVEL_TONES} label={`Overall ${data.overallRisk}`} /> : null}
        </div>
        <FormMessage error={move.isError ? toErrorMessage(move.error) : null} />
        <div className="flex flex-wrap gap-2">
          {editable && !editing ? (
            <Button size="sm" variant="outline" onPress={() => setEditing(true)}>
              Edit
            </Button>
          ) : null}
          {editable ? (
            <Button size="sm" variant="outline" isPending={move.isPending} onPress={() => move.mutate({ action: "suggest" })}>
              Suggest risks from ROPA gaps
            </Button>
          ) : null}
          {actions.includes("submit") ? (
            <Button size="sm" variant="primary" isPending={move.isPending} onPress={() => move.mutate({ action: "submit" })}>
              Submit for approval
            </Button>
          ) : null}
          {actions.includes("approve") ? (
            <Button size="sm" variant="primary" isDisabled={blocking.length > 0} isPending={move.isPending} onPress={() => move.mutate({ action: "approve" })}>
              Approve
            </Button>
          ) : null}
          {actions.includes("reject") ? (
            <FormModal title="Reject to draft" triggerLabel="Reject" triggerVariant="outline">
              {(close) => <NoteForm label="Why" submit="Reject" isPending={move.isPending} onSubmit={(note) => move.mutate({ action: "reject", note }, { onSuccess: close })} />}
            </FormModal>
          ) : null}
        </div>
      </header>

      {data.issues.length ? (
        <Section title="Issues">
          <ul className="flex flex-col gap-2 text-sm">
            {data.issues.map((i) => (
              <li key={i.code} className="flex items-start gap-2">
                <StatusChip status={i.severity} tones={{ blocking: "danger", warning: "warning" }} />
                <span>{i.message}</span>
              </li>
            ))}
          </ul>
        </Section>
      ) : null}

      {editing ? (
        <DpiaEditForm orgId={orgId} dpiaId={dpiaId} detail={data} onDone={() => setEditing(false)} />
      ) : (
        <Section title="Scope and conclusion">
          <KeyValue
            items={[
              ["Period", d.periodStart && d.periodEnd ? `${formatDate(d.periodStart)} – ${formatDate(d.periodEnd)}` : null],
              [
                "Processing activities",
                data.activities.length ? (
                  <ul key="a" className="flex flex-col gap-1">
                    {data.activities.map((a) => (
                      <li key={a.id}>
                        <Link to="/ropa/$activityId" params={{ activityId: a.id }} className="hover:underline">
                          {a.name}
                        </Link>{" "}
                        <span className="text-xs text-muted">{humanize(a.status)}</span>
                      </li>
                    ))}
                  </ul>
                ) : null,
              ],
              ["Conclusion", <TextBlock key="c" text={d.conclusion} />],
            ]}
          />
        </Section>
      )}

      <Section title="Risks" actions={editable ? <DpiaRiskButton orgId={orgId} dpiaId={dpiaId} /> : null}>
        <DpiaRisks orgId={orgId} dpiaId={dpiaId} risks={data.risks} editable={editable} />
      </Section>

      {data.versions.length ? (
        <Section title="Review history">
          <ul className="flex flex-col gap-2 text-sm">
            {data.versions.map((v) => (
              <li key={v.id}>
                v{v.versionNo} · submitted {formatDateTime(v.submittedAt)} · <span className="font-medium">{humanize(v.decision)}</span>
                {v.overallRisk ? <span className="text-muted"> · overall {v.overallRisk}</span> : null}
                {v.decisionNote ? <span className="text-muted"> — {v.decisionNote}</span> : null}
              </li>
            ))}
          </ul>
        </Section>
      ) : null}
    </div>
  );
}

function DpiaEditForm({ orgId, dpiaId, detail, onDone }: { orgId: string; dpiaId: string; detail: DpiaDetail; onDone: () => void }) {
  const { data: activities } = useSuspenseQuery(activitiesQueryOptions(orgId));
  const update = useMutation(updateDpiaMutation(orgId, dpiaId));
  const d = detail.dpia;
  const [annual, setAnnual] = useState(d.isSdfAnnual);
  const [scope, setScope] = useState<ReadonlySet<string>>(new Set(detail.activities.map((a) => a.id)));
  return (
    <Section title="Edit DPIA">
      <Form
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          update.mutate(
            {
              title: fd(f, "title"),
              isSdfAnnual: annual,
              periodStart: fdOrNull(f, "periodStart"),
              periodEnd: fdOrNull(f, "periodEnd"),
              conclusion: fdOrNull(f, "conclusion"),
              activityIds: [...scope],
            },
            { onSuccess: onDone },
          );
        }}
        className="flex flex-col gap-3"
      >
        <FormMessage error={update.isError ? toErrorMessage(update.error) : null} />
        <TextField name="title" defaultValue={d.title} isRequired fullWidth>
          <Label>Title</Label>
          <Input maxLength={200} />
        </TextField>
        <Checkbox isSelected={annual} onChange={setAnnual}>
          <Checkbox.Control>
            <Checkbox.Indicator />
          </Checkbox.Control>
          <Checkbox.Content>
            <Label>Annual Significant Data Fiduciary assessment</Label>
          </Checkbox.Content>
        </Checkbox>
        <div className="grid gap-3 sm:grid-cols-2">
          <TextField name="periodStart" type="date" defaultValue={d.periodStart ?? ""} fullWidth>
            <Label>Period start</Label>
            <Input />
          </TextField>
          <TextField name="periodEnd" type="date" defaultValue={d.periodEnd ?? ""} fullWidth>
            <Label>Period end</Label>
            <Input />
          </TextField>
        </div>
        <fieldset className="flex flex-col gap-1">
          <legend className="mb-1 text-sm font-medium">Processing activities in scope</legend>
          {activities.length === 0 ? <p className="text-xs text-muted">No ROPA activities yet.</p> : null}
          <div className="grid gap-1 sm:grid-cols-2">
            {activities.map((a) => (
              <Checkbox
                key={a.id}
                isSelected={scope.has(a.id)}
                onChange={(on) =>
                  setScope((p) => {
                    const n = new Set(p);
                    if (on) n.add(a.id);
                    else n.delete(a.id);
                    return n;
                  })
                }
              >
                <Checkbox.Control>
                  <Checkbox.Indicator />
                </Checkbox.Control>
                <Checkbox.Content>
                  <Label>{a.name}</Label>
                </Checkbox.Content>
              </Checkbox>
            ))}
          </div>
        </fieldset>
        <TextField name="conclusion" defaultValue={d.conclusion ?? ""} fullWidth>
          <Label>Conclusion</Label>
          <TextArea rows={4} maxLength={5000} />
        </TextField>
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

function DpiaRisks({ orgId, dpiaId, risks, editable }: { orgId: string; dpiaId: string; risks: DpiaRisk[]; editable: boolean }) {
  const remove = useMutation(deleteDpiaRiskMutation(orgId, dpiaId));
  const columns: Column<DpiaRisk>[] = [
    {
      key: "title",
      header: "Risk",
      cell: (r) => (
        <span>
          <span className="font-medium">{r.title}</span>
          {r.mitigation ? <span className="block text-xs text-muted">Mitigation: {r.mitigation}</span> : null}
        </span>
      ),
    },
    { key: "inh", header: "Inherent", cell: (r) => <StatusChip status={r.inherentLevel} tones={LEVEL_TONES} label={`${humanize(r.inherentLevel)} · L${r.likelihood}×I${r.impact}`} /> },
    { key: "res", header: "Residual", cell: (r) => <StatusChip status={r.residualLevel} tones={LEVEL_TONES} /> },
    { key: "status", header: "Status", cell: (r) => humanize(r.status) },
    { key: "control", header: "Control", cell: (r) => r.controlCode ?? "—" },
    ...(editable
      ? [
          {
            key: "act",
            header: "",
            cell: (r: DpiaRisk) => (
              <span className="flex gap-2">
                <DpiaRiskButton orgId={orgId} dpiaId={dpiaId} risk={r} />
                <ConfirmButton label="Remove" confirmLabel="Remove" isPending={remove.isPending} onConfirm={() => remove.mutate(r.id)} />
              </span>
            ),
          },
        ]
      : []),
  ];
  return (
    <div className="flex flex-col gap-2">
      <FormMessage error={remove.isError ? toErrorMessage(remove.error) : null} />
      <DataTable rows={risks} columns={columns} rowKey={(r) => r.id} empty="No risks yet" caption="DPIA risks" />
    </div>
  );
}

function DpiaRiskButton({ orgId, dpiaId, risk }: { orgId: string; dpiaId: string; risk?: DpiaRisk }) {
  const save = useMutation(saveDpiaRiskMutation(orgId, dpiaId));
  const [problem, setProblem] = useState<string | null>(null);
  return (
    <FormModal title={risk ? "Edit risk" : "Add risk"} triggerLabel={risk ? "Edit" : "Add risk"} triggerVariant="outline">
      {(close) => (
        <Form
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            const num = (k: string) => (fd(f, k) === NONE ? null : Number(fd(f, k)));
            const controlCode = fd(f, "controlCode").toUpperCase() || null;
            if (controlCode && !/^DPDP-[A-Z]+-\d{2}$/.test(controlCode)) return setProblem("Control code like DPDP-SEC-01");
            setProblem(null);
            save.mutate(
              {
                ...(risk ? { riskId: risk.id } : {}),
                risk: {
                  title: fd(f, "title"),
                  description: fdOrNull(f, "description"),
                  likelihood: Number(fd(f, "likelihood")),
                  impact: Number(fd(f, "impact")),
                  mitigation: fdOrNull(f, "mitigation"),
                  residualLikelihood: num("residualLikelihood"),
                  residualImpact: num("residualImpact"),
                  controlCode,
                  status: fd(f, "status") as (typeof DPIA_RISK_STATUSES)[number],
                },
              },
              { onSuccess: close },
            );
          }}
          className="flex flex-col gap-3 pb-2"
        >
          <FormMessage error={problem ?? (save.isError ? toErrorMessage(save.error) : null)} />
          <TextField name="title" isRequired defaultValue={risk?.title} fullWidth>
            <Label>Title</Label>
            <Input maxLength={200} />
          </TextField>
          <TextField name="description" defaultValue={risk?.description ?? ""} fullWidth>
            <Label>Description</Label>
            <TextArea rows={2} maxLength={2000} />
          </TextField>
          <div className="grid gap-3 sm:grid-cols-2">
            <EnumSelect name="likelihood" label="Likelihood" options={SCALE} defaultValue={String(risk?.likelihood ?? 3)} />
            <EnumSelect name="impact" label="Impact" options={SCALE} defaultValue={String(risk?.impact ?? 3)} />
            <EnumSelect
              name="residualLikelihood"
              label="Residual likelihood"
              options={[NONE, ...SCALE]}
              optionLabel={(v) => (v === NONE ? "Same" : v)}
              defaultValue={risk?.residualLikelihood ? String(risk.residualLikelihood) : NONE}
            />
            <EnumSelect
              name="residualImpact"
              label="Residual impact"
              options={[NONE, ...SCALE]}
              optionLabel={(v) => (v === NONE ? "Same" : v)}
              defaultValue={risk?.residualImpact ? String(risk.residualImpact) : NONE}
            />
          </div>
          <TextField name="mitigation" defaultValue={risk?.mitigation ?? ""} fullWidth>
            <Label>Mitigation</Label>
            <TextArea rows={2} maxLength={2000} />
          </TextField>
          <div className="grid gap-3 sm:grid-cols-2">
            <TextField name="controlCode" defaultValue={risk?.controlCode ?? ""} fullWidth>
              <Label>Control</Label>
              <Input maxLength={30} placeholder="DPDP-SEC-01" />
              <Description>Optional.</Description>
            </TextField>
            <EnumSelect name="status" label="Status" options={DPIA_RISK_STATUSES} defaultValue={risk?.status ?? "open"} />
          </div>
          <Button type="submit" variant="primary" isPending={save.isPending}>
            Save
          </Button>
        </Form>
      )}
    </FormModal>
  );
}
