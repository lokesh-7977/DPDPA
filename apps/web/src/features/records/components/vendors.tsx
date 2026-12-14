import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { DataTable, FormModal, KeyValue, StatusChip, type Column } from "../../../components/data/index.tsx";
import { CheckGroup, FileField, fd, fdAll, fdOrNull, NoteForm, Section } from "../../../components/data/fields.tsx";
import { FormMessage } from "../../../components/feedback/index.tsx";
import { Button, Form, Input, Label, ListBox, Select, TextField, linkClass } from "../../../components/ui/index.ts";
import { artifactHref } from "../../../lib/artifacts.ts";
import { toErrorMessage } from "../../../lib/errors/index.ts";
import { formatDate, humanize } from "../../../lib/formatters/index.ts";
import { checkUpload, EVIDENCE_TYPES } from "../../../lib/uploads.ts";
import {
  answerAssessmentMutation,
  moveAssessmentMutation,
  recordContractMutation,
  startAssessmentMutation,
  uploadContractMutation,
} from "../../../mutations/records/index.ts";
import { vendorListQueryOptions, vendorQueryOptions } from "../../../queries/records/index.ts";
import type { getVendor, listVendors } from "../../../server/functions/records/index.ts";
import { useCan } from "../../auth/hooks/use-can.ts";
import { useAuthUserId } from "../../auth/hooks/use-session.ts";
import {
  ANSWER_LABEL,
  ANSWERS,
  ASSESSMENT_STATUS_TONES,
  canDecideAssessment,
  CONTRACT_CLAUSES,
  CONTRACT_REF,
  CONTRACT_STATUS_TONES,
  unansweredQuestions,
  VENDOR_RISK_TONES,
  type Answer,
  type AnswerMap,
} from "../utils/records.ts";

type VendorRow = Awaited<ReturnType<typeof listVendors>>[number];
type VendorDetail = Awaited<ReturnType<typeof getVendor>>;
type Assessment = VendorDetail["assessments"][number];
const UNANSWERED = "unanswered";

export function VendorTable({ orgId }: { orgId: string }) {
  const { data } = useSuspenseQuery(vendorListQueryOptions(orgId));
  const columns: Column<VendorRow>[] = [
    {
      key: "name",
      header: "Processor",
      cell: (v) => (
        <Link to="/vendors/$recipientId" params={{ recipientId: v.vendor.id }} className="font-medium hover:underline">
          {v.vendor.name}
          <span className="block text-xs text-muted">
            {humanize(v.vendor.role)} · {v.vendor.country}
          </span>
        </Link>
      ),
    },
    { key: "risk", header: "Risk", cell: (v) => (v.risk ? <StatusChip status={v.risk} tones={VENDOR_RISK_TONES} label={`${humanize(v.risk)}${v.score !== null ? ` · ${v.score}` : ""}`} /> : <span className="text-muted">Not assessed</span>) },
    {
      key: "review",
      header: "Next review",
      cell: (v) => <span className={v.reviewOverdue ? "text-danger" : undefined}>{v.nextReviewOn ? formatDate(v.nextReviewOn) : v.reviewOverdue ? "Due" : "—"}</span>,
    },
    {
      key: "contract",
      header: "Contract",
      cell: (v) =>
        v.contract ? (
          <span>
            {v.contract.reference}
            {v.contract.missingClauses.length ? <span className="block text-xs text-warning">{v.contract.missingClauses.length} clauses missing</span> : null}
          </span>
        ) : (
          <span className="text-warning">None recorded</span>
        ),
    },
  ];
  return (
    <DataTable
      rows={data}
      columns={columns}
      rowKey={(v) => v.vendor.id}
      empty="No processors yet. Add recipients with the processor role in the ROPA registers."
      caption="Processors"
    />
  );
}

export function VendorView({ orgId, recipientId }: { orgId: string; recipientId: string }) {
  const { data } = useSuspenseQuery(vendorQueryOptions(orgId, recipientId));
  const canWrite = useCan("data.write");
  const start = useMutation(startAssessmentMutation(orgId, recipientId));
  const open = data.assessments.find((a) => a.id === data.openAssessmentId) ?? null;
  const past = data.assessments.filter((a) => a.id !== data.openAssessmentId);

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-2">
        <p className="text-sm text-muted">
          {humanize(data.vendor.role)} · {data.vendor.country}
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">{data.vendor.name}</h1>
          {data.risk ? <StatusChip status={data.risk} tones={VENDOR_RISK_TONES} label={`${humanize(data.risk)} risk`} /> : null}
          {data.reviewOverdue ? <StatusChip status="due" tones={{ due: "danger" }} label="Review due" /> : null}
        </div>
        <KeyValue
          items={[
            ["Last assessed", data.assessedOn ? formatDate(data.assessedOn) : null],
            ["Next review", data.nextReviewOn ? formatDate(data.nextReviewOn) : null],
            ["Contract in force", data.contract?.reference ?? null],
          ]}
        />
      </header>

      <Section
        title="Assessment"
        actions={
          !open && canWrite ? (
            <Button size="sm" variant="primary" isPending={start.isPending} onPress={() => start.mutate()}>
              Start assessment
            </Button>
          ) : null
        }
      >
        <FormMessage error={start.isError ? toErrorMessage(start.error) : null} />
        {open ? <OpenAssessment orgId={orgId} assessment={open} questionnaire={data.questionnaire} /> : <p className="text-sm text-muted">No assessment in progress.</p>}
      </Section>

      {past.length ? (
        <Section title="Previous assessments">
          <ul className="flex flex-col gap-3 text-sm">
            {past.map((a) => (
              <li key={a.id} className="flex flex-col gap-1">
                <span className="flex flex-wrap items-center gap-2">
                  <StatusChip status={a.status} tones={ASSESSMENT_STATUS_TONES} />
                  {a.riskRating ? <StatusChip status={a.riskRating} tones={VENDOR_RISK_TONES} label={`${humanize(a.riskRating)} · ${a.score ?? "—"}`} /> : null}
                  <span className="text-muted">{a.decidedAt ? formatDate(a.decidedAt) : formatDate(a.createdAt)}</span>
                </span>
                {a.decisionNote ? <span className="text-muted">{a.decisionNote}</span> : null}
                {a.gaps.length ? (
                  <ul className="ml-4 list-disc text-xs">
                    {a.gaps.map((g) => (
                      <li key={g.question} className={g.critical ? "text-danger" : undefined}>
                        {g.question} — {ANSWER_LABEL[g.answer]} <span className="text-muted">({g.cite})</span>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </li>
            ))}
          </ul>
        </Section>
      ) : null}

      <Contracts orgId={orgId} recipientId={recipientId} contracts={data.contracts} canWrite={canWrite} />
    </div>
  );
}

function OpenAssessment({ orgId, assessment, questionnaire }: { orgId: string; assessment: Assessment; questionnaire: VendorDetail["questionnaire"] }) {
  const meId = useAuthUserId();
  const canWrite = useCan("data.write");
  const canApprove = useCan("data.approve");
  const save = useMutation(answerAssessmentMutation(orgId, assessment.id));
  const move = useMutation(moveAssessmentMutation(orgId, assessment.id));
  const answers = assessment.answers as AnswerMap;
  const missing = unansweredQuestions(questionnaire.questions, answers);
  const editable = assessment.status === "draft" && canWrite;
  const canDecide = assessment.status === "submitted" && canDecideAssessment([assessment.submittedBy], meId, canApprove);

  function onSave(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const next: AnswerMap = {};
    for (const q of questionnaire.questions) {
      const a = fd(f, `q_${q.id}`);
      if (a && a !== UNANSWERED) next[q.id] = { answer: a as Answer, note: fdOrNull(f, `n_${q.id}`) };
    }
    save.mutate(next);
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="flex flex-wrap items-center gap-2 text-sm">
        <StatusChip status={assessment.status} tones={ASSESSMENT_STATUS_TONES} />
        Questionnaire v{assessment.questionnaireVersion} · {questionnaire.questions.length - missing.length}/{questionnaire.questions.length} answered
      </p>
      <FormMessage error={save.isError ? toErrorMessage(save.error) : move.isError ? toErrorMessage(move.error) : null} success={save.isSuccess ? "Answers saved" : null} />
      <form onSubmit={onSave} className="flex flex-col gap-4">
        <ol className="flex flex-col gap-4">
          {questionnaire.questions.map((q, i) => {
            const current = answers[q.id];
            return (
              <li key={q.id} className="flex flex-col gap-2 rounded-xl border border-border p-3">
                <p className="text-sm">
                  <span className="text-muted">{i + 1}. </span>
                  {q.text} <span className="text-xs text-muted">({q.cite}{q.critical ? ", critical" : ""})</span>
                </p>
                {editable ? (
                  <div className="grid gap-2 sm:grid-cols-[12rem_1fr]">
                    <Select name={`q_${q.id}`} defaultSelectedKey={current?.answer ?? UNANSWERED} aria-label="Answer">
                      <Select.Trigger>
                        <Select.Value />
                        <Select.Indicator />
                      </Select.Trigger>
                      <Select.Popover>
                        <ListBox>
                          {[UNANSWERED, ...ANSWERS.filter((a) => a !== "na" || q.allowNa)].map((a) => (
                            <ListBox.Item key={a} id={a} textValue={a === UNANSWERED ? "Not answered" : ANSWER_LABEL[a as Answer]}>
                              {a === UNANSWERED ? "Not answered" : ANSWER_LABEL[a as Answer]}
                              <ListBox.ItemIndicator />
                            </ListBox.Item>
                          ))}
                        </ListBox>
                      </Select.Popover>
                    </Select>
                    <TextField name={`n_${q.id}`} defaultValue={current?.note ?? ""} aria-label="Note" fullWidth>
                      <Input maxLength={2000} placeholder="Note / evidence (optional)" />
                    </TextField>
                  </div>
                ) : (
                  <p className="text-sm font-medium">
                    {current ? ANSWER_LABEL[current.answer] : <span className="text-muted">Not answered</span>}
                    {current?.note ? <span className="font-normal text-muted"> — {current.note}</span> : null}
                  </p>
                )}
              </li>
            );
          })}
        </ol>
        {editable ? (
          <div className="flex flex-wrap gap-2">
            <Button type="submit" variant="outline" isPending={save.isPending}>
              Save answers
            </Button>
            <Button variant="primary" isDisabled={missing.length > 0} isPending={move.isPending} onPress={() => move.mutate({ action: "submit" })}>
              Submit
            </Button>
            {missing.length ? <span className="self-center text-xs text-muted">Save an answer to every question to submit.</span> : null}
          </div>
        ) : null}
      </form>
      {assessment.status === "submitted" ? (
        canDecide ? (
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" isPending={move.isPending} onPress={() => move.mutate({ action: "approve" })}>
              Approve
            </Button>
            <FormModal title="Reject assessment" triggerLabel="Reject" triggerVariant="outline">
              {(close) => <NoteForm label="Reason" submit="Reject" max={2000} isPending={move.isPending} onSubmit={(note) => move.mutate({ action: "reject", note }, { onSuccess: close })} />}
            </FormModal>
          </div>
        ) : (
          <p className="text-sm text-muted">Waiting for a privacy officer or admin who did not work on it to decide.</p>
        )
      ) : null}
    </div>
  );
}

function Contracts({
  orgId,
  recipientId,
  contracts,
  canWrite,
}: {
  orgId: string;
  recipientId: string;
  contracts: VendorDetail["contracts"];
  canWrite: boolean;
}) {
  return (
    <Section title="Contracts" actions={canWrite ? <RecordContract orgId={orgId} recipientId={recipientId} /> : null}>
      {contracts.length === 0 ? (
        <p className="text-sm text-muted">No contracts recorded.</p>
      ) : (
        <ul className="flex flex-col divide-y divide-separator text-sm">
          {contracts.map((c) => (
            <li key={c.id} className="flex flex-col gap-2 py-3">
              <span className="flex flex-wrap items-center gap-2">
                <span className="font-medium">{c.reference}</span>
                <StatusChip status={c.status} tones={CONTRACT_STATUS_TONES} />
                <span className="text-muted">
                  signed {formatDate(c.signedOn)}
                  {c.expiresOn ? ` · expires ${formatDate(c.expiresOn)}` : ""}
                </span>
                {c.artifactId ? (
                  <a className={linkClass} href={artifactHref(orgId, c.artifactId)} download>
                    Signed copy
                  </a>
                ) : null}
              </span>
              {c.missingClauses.length ? (
                <span className="text-xs text-warning">Missing: {c.missingClauses.map((m) => `${humanize(m.clause)} (${m.cite})`).join(", ")}</span>
              ) : (
                <span className="text-xs text-success">All checklist clauses present</span>
              )}
              {!c.artifactId && canWrite ? <ContractUpload orgId={orgId} contractId={c.id} /> : null}
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

function RecordContract({ orgId, recipientId }: { orgId: string; recipientId: string }) {
  const record = useMutation(recordContractMutation(orgId, recipientId));
  const [problem, setProblem] = useState<string | null>(null);
  return (
    <FormModal title="Record a signed contract" triggerLabel="Record contract" triggerVariant="outline">
      {(close) => (
        <Form
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            const reference = fd(f, "reference");
            const signedOn = fd(f, "signedOn");
            const p = !CONTRACT_REF.test(reference) ? "Reference: letters, digits, / . _ - and spaces" : !signedOn ? "Enter the signing date" : null;
            setProblem(p);
            if (p) return;
            record.mutate(
              {
                reference,
                signedOn,
                expiresOn: fdOrNull(f, "expiresOn"),
                clauses: fdAll(f, "clauses").filter((c): c is (typeof CONTRACT_CLAUSES)[number] => (CONTRACT_CLAUSES as readonly string[]).includes(c)),
              },
              { onSuccess: close },
            );
          }}
          className="flex flex-col gap-3 pb-2"
        >
          <FormMessage error={problem ?? (record.isError ? toErrorMessage(record.error) : null)} />
          <TextField name="reference" isRequired fullWidth>
            <Label>Reference</Label>
            <Input maxLength={100} placeholder="DPA-2026-001" />
          </TextField>
          <div className="grid gap-3 sm:grid-cols-2">
            <TextField name="signedOn" type="date" isRequired fullWidth>
              <Label>Signed on</Label>
              <Input />
            </TextField>
            <TextField name="expiresOn" type="date" fullWidth>
              <Label>Expires on</Label>
              <Input />
            </TextField>
          </div>
          <CheckGroup name="clauses" legend="Clauses it contains" options={CONTRACT_CLAUSES.map((c) => ({ id: c, label: humanize(c) }))} />
          <Button type="submit" variant="primary" isPending={record.isPending}>
            Record
          </Button>
        </Form>
      )}
    </FormModal>
  );
}

function ContractUpload({ orgId, contractId }: { orgId: string; contractId: string }) {
  const upload = useMutation(uploadContractMutation(orgId));
  const [problem, setProblem] = useState<string | null>(null);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        const file = form.get("file");
        const p = !(file instanceof File) || file.size === 0 ? "Choose a file" : checkUpload(file, EVIDENCE_TYPES);
        setProblem(p);
        if (p) return;
        form.set("orgId", orgId);
        form.set("contractId", contractId);
        upload.mutate(form);
      }}
      className="flex flex-wrap items-end gap-3"
    >
      <FileField label="Signed copy" accept={EVIDENCE_TYPES.join(",")} hint="PDF or image, up to 10 MB. Attached once." />
      <Button type="submit" size="sm" variant="outline" isPending={upload.isPending}>
        Upload
      </Button>
      <FormMessage error={problem ?? (upload.isError ? toErrorMessage(upload.error) : null)} />
    </form>
  );
}
