import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { Link, useRouter } from "@tanstack/react-router";
import { useState } from "react";
import { DataTable, FormModal, KeyValue, StatusChip, TextBlock, type Column } from "../../../components/data/index.tsx";
import { BoolField, CheckGroup, EnumSelect, fd, fdAll, fdBool, fdOrNull, NoteForm, Section } from "../../../components/data/fields.tsx";
import { FormMessage } from "../../../components/feedback/index.tsx";
import { Button, Form, Input, Label, TextArea, TextField } from "../../../components/ui/index.ts";
import { toErrorMessage } from "../../../lib/errors/index.ts";
import { formatDate, formatDateTime, humanize } from "../../../lib/formatters/index.ts";
import { createAiMutation, moveAiMutation, updateAiMutation } from "../../../mutations/records/index.ts";
import { aiListQueryOptions, aiQueryOptions } from "../../../queries/records/index.ts";
import { activitiesQueryOptions, registersQueryOptions } from "../../../queries/ropa/index.ts";
import type { getAiSystem, listAiSystems } from "../../../server/functions/records/index.ts";
import { useCan } from "../../auth/hooks/use-can.ts";
import { AI_HOSTINGS, AI_KINDS, AI_STATUS_TONES, AI_TIER_TONES, aiActions, VENDOR_TRAINING } from "../utils/records.ts";

type AiRow = Awaited<ReturnType<typeof listAiSystems>>[number];
type AiDetail = Awaited<ReturnType<typeof getAiSystem>>;
const NO_VENDOR = "none";
const GAP_TONES = { high: "danger", medium: "warning", low: "default" } as const;

export function AiTable({ orgId }: { orgId: string }) {
  const { data } = useSuspenseQuery(aiListQueryOptions(orgId));
  const columns: Column<AiRow>[] = [
    {
      key: "name",
      header: "AI system",
      cell: (a) => (
        <Link to="/ai-systems/$aiSystemId" params={{ aiSystemId: a.id }} className="font-medium hover:underline">
          {a.name}
          <span className="block text-xs text-muted">{a.code}</span>
        </Link>
      ),
    },
    { key: "kind", header: "Kind", cell: (a) => humanize(a.kind) },
    { key: "tier", header: "Risk tier", cell: (a) => <StatusChip status={a.riskTier} tones={AI_TIER_TONES} /> },
    { key: "status", header: "Status", cell: (a) => <StatusChip status={a.status} tones={AI_STATUS_TONES} /> },
    { key: "pd", header: "Personal data", cell: (a) => (a.processesPersonalData ? "Yes" : "No") },
    { key: "upd", header: "Updated", cell: (a) => formatDate(a.updatedAt) },
  ];
  return <DataTable rows={data} columns={columns} rowKey={(a) => a.id} empty="No AI systems registered" caption="AI register" />;
}

export function CreateAiButton({ orgId }: { orgId: string }) {
  const router = useRouter();
  const create = useMutation(createAiMutation(orgId));
  const [problem, setProblem] = useState<string | null>(null);
  if (!useCan("data.write")) return null;
  return (
    <FormModal title="Register an AI system" triggerLabel="Add AI system">
      {(close) => (
        <Form
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            const input = { code: fd(f, "code"), name: fd(f, "name"), purpose: fd(f, "purpose"), kind: fd(f, "kind") as (typeof AI_KINDS)[number] };
            const p = !/^[a-z0-9][a-z0-9_.-]{0,63}$/.test(input.code) ? "Code: lowercase letters, digits, _ . -" : !input.name || !input.purpose ? "Name and purpose are required" : null;
            setProblem(p);
            if (p) return;
            create.mutate(input, {
              onSuccess: ({ id }) => {
                close();
                void router.navigate({ to: "/ai-systems/$aiSystemId", params: { aiSystemId: id } });
              },
            });
          }}
          className="flex flex-col gap-3 pb-2"
        >
          <FormMessage error={problem ?? (create.isError ? toErrorMessage(create.error) : null)} />
          <TextField name="name" isRequired fullWidth>
            <Label>Name</Label>
            <Input maxLength={200} placeholder="Support chatbot" />
          </TextField>
          <TextField name="code" isRequired fullWidth>
            <Label>Code</Label>
            <Input maxLength={64} placeholder="support_chatbot" />
          </TextField>
          <TextField name="purpose" isRequired fullWidth>
            <Label>Purpose</Label>
            <TextArea rows={3} maxLength={2000} />
          </TextField>
          <EnumSelect name="kind" label="Kind" options={AI_KINDS} defaultValue="llm_app" />
          <Button type="submit" variant="primary" isPending={create.isPending}>
            Register
          </Button>
        </Form>
      )}
    </FormModal>
  );
}

export function AiView({ orgId, aiSystemId }: { orgId: string; aiSystemId: string }) {
  const { data } = useSuspenseQuery(aiQueryOptions(orgId, aiSystemId));
  const s = data.system;
  const actions = aiActions(s.status, { canWrite: useCan("data.write"), canApprove: useCan("data.approve") });
  const move = useMutation(moveAiMutation(orgId, aiSystemId));
  const [editing, setEditing] = useState(false);

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-2">
        <p className="text-sm text-muted">
          {s.code} · v{s.latestVersionNo}
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">{s.name}</h1>
          <StatusChip status={s.status} tones={AI_STATUS_TONES} />
          <StatusChip status={data.riskTier} tones={AI_TIER_TONES} label={`${humanize(data.riskTier)} risk`} />
        </div>
        <FormMessage error={move.isError ? toErrorMessage(move.error) : null} />
        <div className="flex flex-wrap gap-2">
          {actions.includes("edit") && !editing ? (
            <Button size="sm" variant="outline" onPress={() => setEditing(true)}>
              Edit{s.status === "approved" ? " (back to draft)" : ""}
            </Button>
          ) : null}
          {actions.includes("submit") ? (
            <Button size="sm" variant="primary" isPending={move.isPending} onPress={() => move.mutate({ action: "submit" })}>
              Submit for approval
            </Button>
          ) : null}
          {actions.includes("approve") ? (
            <Button size="sm" variant="primary" isPending={move.isPending} onPress={() => move.mutate({ action: "approve" })}>
              Approve
            </Button>
          ) : null}
          {actions.includes("reject") ? (
            <FormModal title="Reject to draft" triggerLabel="Reject" triggerVariant="outline">
              {(close) => <NoteForm label="Why" submit="Reject" isPending={move.isPending} onSubmit={(note) => move.mutate({ action: "reject", note }, { onSuccess: close })} />}
            </FormModal>
          ) : null}
          {actions.includes("retire") ? (
            <Button size="sm" variant="ghost" isPending={move.isPending} onPress={() => move.mutate({ action: "retire" })}>
              Retire
            </Button>
          ) : null}
        </div>
      </header>

      {data.gaps.length ? (
        <Section title="Gaps (AIGIS baseline)">
          <ul className="flex flex-col gap-2 text-sm">
            {data.gaps.map((g) => (
              <li key={g.code} className="flex items-start gap-2">
                <StatusChip status={g.severity} tones={GAP_TONES} />
                <span>
                  {g.message} <span className="text-xs text-muted">{g.control}</span>
                </span>
              </li>
            ))}
          </ul>
        </Section>
      ) : null}

      {editing ? (
        <AiEditForm orgId={orgId} aiSystemId={aiSystemId} detail={data} onDone={() => setEditing(false)} />
      ) : (
        <Section title="Details">
          <KeyValue
            items={[
              ["Purpose", <TextBlock key="p" text={s.purpose} />],
              ["Kind / hosting", `${humanize(s.kind)} · ${humanize(s.hosting)}`],
              ["Model", s.model],
              ["Provider", data.vendor ? `${data.vendor.name} · ${data.vendor.country}${data.vendor.contractRef ? ` · ${data.vendor.contractRef}` : ""}` : null],
              ["Provider trains on data", humanize(s.vendorTrainsOnData)],
              ["Personal data", s.processesPersonalData ? "Yes" : "No"],
              ["Automated decisions", s.automatedDecisions ? "Yes" : "No"],
              ["Children", s.involvesChildren ? "Yes" : "No"],
              ["Behavioural profiling", s.behaviouralProfiling ? "Yes" : "No"],
              ["Notice provided", s.noticeProvided ? "Yes" : "No"],
              ["Human oversight", <TextBlock key="h" text={s.humanOversight} />],
              [
                "Processing activities",
                data.activities.length
                  ? data.activities.map((a, i) => (
                      <span key={a.id}>
                        {i ? ", " : ""}
                        <Link to="/ropa/$activityId" params={{ activityId: a.id }} className="hover:underline">
                          {a.code}
                        </Link>
                      </span>
                    ))
                  : null,
              ],
            ]}
          />
        </Section>
      )}

      <Section title="Personal data seen reaching this AI (code scans)">
        {data.observedData.length === 0 ? (
          <p className="text-sm text-muted">No flows observed.</p>
        ) : (
          <div className="flex flex-col gap-3 text-sm">
            <p>{data.observedData.map((d) => `${d.name} (${humanize(d.sensitivity)})`).join(", ")}</p>
            <ul className="flex flex-col gap-1 text-xs text-muted">
              {data.observedFlows.map((fl, i) => (
                <li key={`${fl.assetId}-${i}`}>
                  {fl.filePath ? `${fl.filePath}${fl.line ? `:${fl.line}` : ""}` : "Unknown file"} → {fl.sinkName ?? "AI call"}: {fl.dataElements.join(", ")}
                  {fl.risky ? <span className="text-danger"> · risky</span> : null}
                </li>
              ))}
            </ul>
          </div>
        )}
      </Section>

      {data.versions.length ? (
        <Section title="Review history">
          <ul className="flex flex-col gap-2 text-sm">
            {data.versions.map((v) => (
              <li key={v.id}>
                v{v.versionNo} · {humanize(v.riskTier)} risk · submitted {formatDateTime(v.submittedAt)} · <span className="font-medium">{humanize(v.decision)}</span>
                {v.decisionNote ? <span className="text-muted"> — {v.decisionNote}</span> : null}
              </li>
            ))}
          </ul>
        </Section>
      ) : null}
    </div>
  );
}

function AiEditForm({ orgId, aiSystemId, detail, onDone }: { orgId: string; aiSystemId: string; detail: AiDetail; onDone: () => void }) {
  const { data: reg } = useSuspenseQuery(registersQueryOptions(orgId));
  const { data: activities } = useSuspenseQuery(activitiesQueryOptions(orgId));
  const update = useMutation(updateAiMutation(orgId, aiSystemId));
  const s = detail.system;
  return (
    <Section title="Edit AI system">
      <Form
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          const vendor = fd(f, "vendorRecipientId");
          update.mutate(
            {
              name: fd(f, "name"),
              purpose: fd(f, "purpose"),
              kind: fd(f, "kind") as (typeof AI_KINDS)[number],
              hosting: fd(f, "hosting") as (typeof AI_HOSTINGS)[number],
              model: fdOrNull(f, "model"),
              vendorRecipientId: vendor && vendor !== NO_VENDOR ? vendor : null,
              vendorTrainsOnData: fd(f, "vendorTrainsOnData") as (typeof VENDOR_TRAINING)[number],
              processesPersonalData: fdBool(f, "processesPersonalData"),
              automatedDecisions: fdBool(f, "automatedDecisions"),
              involvesChildren: fdBool(f, "involvesChildren"),
              behaviouralProfiling: fdBool(f, "behaviouralProfiling"),
              noticeProvided: fdBool(f, "noticeProvided"),
              humanOversight: fdOrNull(f, "humanOversight"),
              activityIds: fdAll(f, "activityIds"),
            },
            { onSuccess: onDone },
          );
        }}
        className="flex flex-col gap-3"
      >
        <FormMessage error={update.isError ? toErrorMessage(update.error) : null} />
        <TextField name="name" defaultValue={s.name} isRequired fullWidth>
          <Label>Name</Label>
          <Input maxLength={200} />
        </TextField>
        <TextField name="purpose" defaultValue={s.purpose} isRequired fullWidth>
          <Label>Purpose</Label>
          <TextArea rows={3} maxLength={2000} />
        </TextField>
        <div className="grid gap-3 sm:grid-cols-2">
          <EnumSelect name="kind" label="Kind" options={AI_KINDS} defaultValue={s.kind} />
          <EnumSelect name="hosting" label="Hosting" options={AI_HOSTINGS} defaultValue={s.hosting} />
          <TextField name="model" defaultValue={s.model ?? ""} fullWidth>
            <Label>Model</Label>
            <Input maxLength={200} placeholder="e.g. a hosted LLM" />
          </TextField>
          <EnumSelect
            name="vendorRecipientId"
            label="Provider (ROPA recipient)"
            options={[NO_VENDOR, ...reg.recipients.map((r) => r.id)]}
            optionLabel={(id) => (id === NO_VENDOR ? "None" : (reg.recipients.find((r) => r.id === id)?.name ?? id))}
            defaultValue={s.vendorRecipientId ?? NO_VENDOR}
          />
          <EnumSelect name="vendorTrainsOnData" label="Provider trains on your data" options={VENDOR_TRAINING} defaultValue={s.vendorTrainsOnData} />
        </div>
        <div className="grid gap-1 sm:grid-cols-2">
          <BoolField name="processesPersonalData" label="Processes personal data" defaultSelected={s.processesPersonalData} />
          <BoolField name="automatedDecisions" label="Automated decisions with significant effect" defaultSelected={s.automatedDecisions} />
          <BoolField name="involvesChildren" label="Involves children" defaultSelected={s.involvesChildren} />
          <BoolField name="behaviouralProfiling" label="Behavioural profiling" defaultSelected={s.behaviouralProfiling} />
          <BoolField name="noticeProvided" label="Notice provided to people" defaultSelected={s.noticeProvided} />
        </div>
        <TextField name="humanOversight" defaultValue={s.humanOversight ?? ""} fullWidth>
          <Label>Human oversight</Label>
          <TextArea rows={2} maxLength={2000} />
        </TextField>
        <CheckGroup
          name="activityIds"
          legend="Processing activities it serves"
          options={activities.map((a) => ({ id: a.id, label: a.name }))}
          selected={detail.activities.map((a) => a.id)}
          empty="No ROPA activities yet."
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
