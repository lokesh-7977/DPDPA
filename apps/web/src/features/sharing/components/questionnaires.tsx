import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { Link, useRouter } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { ConfirmButton, DataTable, FormModal, Pager, StatusChip, TextBlock, type Column } from "../../../components/data/index.tsx";
import { EnumSelect, FileField, fd, fdOrNull, Section } from "../../../components/data/fields.tsx";
import { FormMessage } from "../../../components/feedback/index.tsx";
import { Button, Description, Form, Input, Label, TextArea, TextField } from "../../../components/ui/index.ts";
import { toErrorMessage } from "../../../lib/errors/index.ts";
import { formatDate, humanize } from "../../../lib/formatters/index.ts";
import type { Paging } from "../../../lib/paging.ts";
import {
  answerItemMutation,
  completeQuestionnaireMutation,
  createQuestionnaireMutation,
  moveAnswerMutation,
  saveAnswerMutation,
} from "../../../mutations/sharing/index.ts";
import { answersQueryOptions, questionnaireQueryOptions, questionnairesQueryOptions } from "../../../queries/sharing/index.ts";
import { exportQuestionnaire, type getQuestionnaire, type listAnswers, type listQuestionnaires } from "../../../server/functions/sharing/index.ts";
import { useCan } from "../../auth/hooks/use-can.ts";
import {
  ANSWER_TOPICS,
  csvProblem,
  exportFileName,
  ITEM_STATUS_TONES,
  parseKeywords,
  Q_STATUS_TONES,
  questionsFromText,
  type AnswerTopic,
} from "../utils/sharing.ts";

type QRow = Awaited<ReturnType<typeof listQuestionnaires>>[number];
type Item = Awaited<ReturnType<typeof getQuestionnaire>>["items"][number];
type LibAnswer = Awaited<ReturnType<typeof listAnswers>>[number];

/* ─── Answer library ──────────────────────────────────────────────────────── */

export function AnswerLibrary({ orgId }: { orgId: string }) {
  const { data } = useSuspenseQuery(answersQueryOptions(orgId));
  const canWrite = useCan("data.write");
  const canApprove = useCan("data.approve");
  const move = useMutation(moveAnswerMutation(orgId));
  const columns: Column<LibAnswer>[] = [
    {
      key: "q",
      header: "Question / answer",
      cell: (a) => (
        <span className="flex flex-col gap-1">
          <span className="font-medium">{a.question}</span>
          <span className="line-clamp-3 text-muted">{a.answer}</span>
        </span>
      ),
    },
    { key: "topic", header: "Topic", cell: (a) => humanize(a.topic) },
    { key: "status", header: "Status", cell: (a) => <StatusChip status={a.status} tones={{ draft: "warning", approved: "success" }} /> },
    ...(canWrite || canApprove
      ? [
          {
            key: "act",
            header: "",
            cell: (a: LibAnswer) => (
              <span className="flex gap-2">
                {canWrite ? <AnswerButton orgId={orgId} answer={a} /> : null}
                {canApprove && a.status === "draft" ? (
                  <Button size="sm" variant="primary" isPending={move.isPending} onPress={() => move.mutate({ action: "approve", answerId: a.id })}>
                    Approve
                  </Button>
                ) : null}
              </span>
            ),
          },
        ]
      : []),
  ];
  return (
    <div className="flex flex-col gap-3">
      <FormMessage
        error={move.isError ? toErrorMessage(move.error) : null}
        success={move.data && move.variables?.action === "suggest" ? `${move.data.drafted} answers drafted from your records. Review and approve them.` : null}
      />
      {canWrite ? (
        <div className="flex flex-wrap gap-2">
          <AnswerButton orgId={orgId} />
          <Button size="sm" variant="outline" isPending={move.isPending && move.variables?.action === "suggest"} onPress={() => move.mutate({ action: "suggest" })}>
            Draft standard answers
          </Button>
        </div>
      ) : null}
      <DataTable rows={data} columns={columns} rowKey={(a) => a.id} empty="No answers yet" caption="Answer library" />
      <p className="text-xs text-muted">Only approved answers pre-fill questionnaires. An approver must not have written the answer.</p>
    </div>
  );
}

function AnswerButton({ orgId, answer }: { orgId: string; answer?: LibAnswer }) {
  const save = useMutation(saveAnswerMutation(orgId));
  return (
    <FormModal title={answer ? "Edit answer" : "New answer"} triggerLabel={answer ? "Edit" : "New answer"} triggerVariant={answer ? "outline" : "primary"}>
      {(close) => (
        <Form
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            save.mutate(
              {
                ...(answer ? { answerId: answer.id } : {}),
                answer: { topic: fd(f, "topic") as AnswerTopic, question: fd(f, "question"), answer: fd(f, "answer"), keywords: parseKeywords(fd(f, "keywords")) },
              },
              { onSuccess: close },
            );
          }}
          className="flex flex-col gap-3 pb-2"
        >
          <FormMessage error={save.isError ? toErrorMessage(save.error) : null} />
          {answer?.status === "approved" ? <p className="text-sm text-warning">Saving returns it to draft until approved again.</p> : null}
          <EnumSelect name="topic" label="Topic" options={ANSWER_TOPICS} defaultValue={answer?.topic ?? "governance"} />
          <TextField name="question" isRequired defaultValue={answer?.question} fullWidth>
            <Label>Question</Label>
            <Input maxLength={500} />
          </TextField>
          <TextField name="answer" isRequired defaultValue={answer?.answer} fullWidth>
            <Label>Answer</Label>
            <TextArea rows={5} maxLength={5000} />
          </TextField>
          <TextField name="keywords" defaultValue={answer?.keywords.join(", ") ?? ""} fullWidth>
            <Label>Keywords</Label>
            <Input />
            <Description>Help matching; comma separated.</Description>
          </TextField>
          <Button type="submit" variant="primary" isPending={save.isPending}>
            Save
          </Button>
        </Form>
      )}
    </FormModal>
  );
}

/* ─── Questionnaires ──────────────────────────────────────────────────────── */

export function QuestionnaireTable({ orgId, paging }: { orgId: string; paging: Paging }) {
  const { data } = useSuspenseQuery(questionnairesQueryOptions(orgId, paging));
  const columns: Column<QRow>[] = [
    {
      key: "name",
      header: "Questionnaire",
      cell: (q) => (
        <Link to="/questionnaires/$questionnaireId" params={{ questionnaireId: q.id }} className="font-medium hover:underline">
          {q.name}
          {q.requester ? <span className="block text-xs text-muted">{q.requester}</span> : null}
        </Link>
      ),
    },
    { key: "status", header: "Status", cell: (q) => <StatusChip status={q.status} tones={Q_STATUS_TONES} /> },
    { key: "due", header: "Due", cell: (q) => (q.dueDate ? formatDate(q.dueDate) : "—") },
    { key: "created", header: "Imported", cell: (q) => formatDate(q.createdAt) },
  ];
  return (
    <div className="flex flex-col gap-3">
      <DataTable rows={data} columns={columns} rowKey={(q) => q.id} empty="No questionnaires yet" caption="Questionnaires" />
      <Pager limit={paging.limit} offset={paging.offset} hasMore={data.length === paging.limit} linkProps={(offset) => ({ to: "/questionnaires", search: { ...paging, offset } })} />
    </div>
  );
}

export function ImportQuestionnaireButton({ orgId }: { orgId: string }) {
  const router = useRouter();
  const create = useMutation(createQuestionnaireMutation(orgId));
  const [problem, setProblem] = useState<string | null>(null);
  if (!useCan("data.write")) return null;

  async function onSubmit(e: FormEvent<HTMLFormElement>, close: () => void) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const base = { name: fd(f, "name"), requester: fdOrNull(f, "requester"), dueDate: fdOrNull(f, "dueDate") };
    if (!base.name) return setProblem("Name the questionnaire");
    const file = f.get("file");
    const done = {
      onSuccess: ({ id }: { id: string }) => {
        close();
        void router.navigate({ to: "/questionnaires/$questionnaireId", params: { questionnaireId: id } });
      },
    };
    if (file instanceof File && file.size > 0) {
      if (file.size > 4_000_000) return setProblem("The CSV is too large.");
      const csv = await file.text();
      const p = csvProblem(csv);
      setProblem(p);
      if (p) return;
      create.mutate({ source: "csv", ...base, csv, column: fdOrNull(f, "column") }, done);
      return;
    }
    const questions = questionsFromText(fd(f, "questions"));
    if (questions.length === 0) return setProblem("Paste questions (one per line) or choose a CSV file");
    setProblem(null);
    create.mutate({ source: "text", ...base, questions }, done);
  }

  return (
    <FormModal title="Import a questionnaire" triggerLabel="Import questionnaire">
      {(close) => (
        <form onSubmit={(e) => void onSubmit(e, close)} className="flex flex-col gap-3 pb-2">
          <FormMessage error={problem ?? (create.isError ? toErrorMessage(create.error) : null)} />
          <TextField name="name" isRequired fullWidth>
            <Label>Name</Label>
            <Input maxLength={200} placeholder="Acme vendor due diligence" />
          </TextField>
          <div className="grid gap-3 sm:grid-cols-2">
            <TextField name="requester" fullWidth>
              <Label>From</Label>
              <Input maxLength={200} />
            </TextField>
            <TextField name="dueDate" type="date" fullWidth>
              <Label>Due</Label>
              <Input />
            </TextField>
          </div>
          <FileField label="CSV file" accept=".csv,text/csv" hint="Excel: Save as CSV. Questions from a “question” column, else the first column." />
          <TextField name="column" fullWidth>
            <Label>Question column (optional)</Label>
            <Input maxLength={200} placeholder="name or number" />
          </TextField>
          <TextField name="questions" fullWidth>
            <Label>Or paste questions</Label>
            <TextArea rows={6} placeholder="One question per line" />
          </TextField>
          <Button type="submit" variant="primary" isPending={create.isPending}>
            Import
          </Button>
        </form>
      )}
    </FormModal>
  );
}

export function QuestionnaireView({ orgId, questionnaireId }: { orgId: string; questionnaireId: string }) {
  const { data } = useSuspenseQuery(questionnaireQueryOptions(orgId, questionnaireId));
  const q = data.questionnaire;
  const canWrite = useCan("data.write");
  const canApprove = useCan("data.approve");
  const complete = useMutation(completeQuestionnaireMutation(orgId, questionnaireId));
  const [exportError, setExportError] = useState<string | null>(null);
  const open = q.status === "open";
  const unanswered = data.items.filter((i) => i.status !== "answered").length;

  async function onExport() {
    setExportError(null);
    try {
      const body = await exportQuestionnaire({ data: { orgId, questionnaireId } });
      const url = URL.createObjectURL(new Blob([JSON.stringify(body, null, 2)], { type: "application/json" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = exportFileName(q.name);
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setExportError(toErrorMessage(err));
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-2">
        <p className="text-sm text-muted">
          {q.requester ?? "Questionnaire"}
          {q.dueDate ? ` · due ${formatDate(q.dueDate)}` : ""}
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">{q.name}</h1>
          <StatusChip status={q.status} tones={Q_STATUS_TONES} />
        </div>
        <p className="text-sm text-muted">
          {data.items.length - unanswered} of {data.items.length} answered
        </p>
        <FormMessage error={exportError ?? (complete.isError ? toErrorMessage(complete.error) : null)} />
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onPress={() => void onExport()}>
            Export JSON
          </Button>
          {open && canApprove ? (
            <ConfirmButton
              label="Complete"
              confirmLabel="Freeze answers"
              variant="primary"
              isPending={complete.isPending}
              onConfirm={() => complete.mutate()}
            />
          ) : null}
          {open && canApprove && unanswered ? <span className="self-center text-xs text-muted">Every question needs an answer first.</span> : null}
        </div>
      </header>
      <ol className="flex flex-col gap-3">
        {data.items.map((i) => (
          <QuestionItem key={i.id} orgId={orgId} questionnaireId={questionnaireId} item={i} editable={open && canWrite} />
        ))}
      </ol>
    </div>
  );
}

function QuestionItem({ orgId, questionnaireId, item, editable }: { orgId: string; questionnaireId: string; item: Item; editable: boolean }) {
  const save = useMutation(answerItemMutation(orgId, questionnaireId));
  const [editing, setEditing] = useState(false);
  return (
    <li>
      <Section
        title={`${item.number}. ${item.question}`}
        actions={<StatusChip status={item.status} tones={ITEM_STATUS_TONES} label={item.status === "suggested" && item.matchScore !== null ? `Suggested · ${Math.round(item.matchScore * 100)}% match` : humanize(item.status)} />}
      >
        <div className="flex flex-col gap-2 text-sm">
          <FormMessage error={save.isError ? toErrorMessage(save.error) : null} />
          {editing ? (
            <Form
              onSubmit={(e) => {
                e.preventDefault();
                const answer = fd(new FormData(e.currentTarget), "answer");
                if (answer) save.mutate({ itemId: item.id, answer }, { onSuccess: () => setEditing(false) });
              }}
              className="flex flex-col gap-2"
            >
              <TextField name="answer" defaultValue={item.answer ?? ""} aria-label="Answer" fullWidth>
                <TextArea rows={4} maxLength={5000} />
              </TextField>
              <div className="flex gap-2">
                <Button type="submit" size="sm" variant="primary" isPending={save.isPending}>
                  Save
                </Button>
                <Button size="sm" variant="ghost" onPress={() => setEditing(false)}>
                  Cancel
                </Button>
              </div>
            </Form>
          ) : (
            <>
              <TextBlock text={item.answer} />
              {editable ? (
                <div className="flex gap-2">
                  {item.status === "suggested" ? (
                    <Button size="sm" variant="primary" isPending={save.isPending} onPress={() => save.mutate({ itemId: item.id })}>
                      Accept suggestion
                    </Button>
                  ) : null}
                  <Button size="sm" variant="outline" onPress={() => setEditing(true)}>
                    {item.answer ? "Edit" : "Answer"}
                  </Button>
                </div>
              ) : null}
            </>
          )}
        </div>
      </Section>
    </li>
  );
}
