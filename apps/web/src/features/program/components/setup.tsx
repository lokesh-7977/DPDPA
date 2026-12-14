import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { FormMessage } from "../../../components/feedback/index.tsx";
import { Button, Card, Checkbox, Chip, Label, ProgressBar } from "../../../components/ui/index.ts";
import { toErrorMessage } from "../../../lib/errors/index.ts";
import { formatDate, humanize } from "../../../lib/formatters/index.ts";
import { submitProgramMutation } from "../../../mutations/program/index.ts";
import { programQueryOptions } from "../../../queries/program/index.ts";
import { useCan } from "../../auth/hooks/use-can.ts";
import { answersFromState, type AnswerState } from "../utils/program.ts";

/** Previous answers → wizard state (booleans back to yes / no). */
const toState = (answers: Record<string, unknown> | null): AnswerState =>
  Object.fromEntries(
    Object.entries(answers ?? {}).map(([k, v]) => [k, typeof v === "boolean" ? (v ? "yes" : "no") : (v as string | string[])]),
  );

/** 11-question programme interview, one question per step; the plan is shown after. */
export function ProgramSetup({ orgId }: { orgId: string }) {
  const { data } = useSuspenseQuery(programQueryOptions(orgId));
  const canApprove = useCan("data.approve");
  const questions = data.questionnaire.questions;
  const [editing, setEditing] = useState(data.profile === null);
  const [step, setStep] = useState(0);
  const [state, setState] = useState<AnswerState>(() => toState(data.profile?.answers ?? null));
  const submit = useMutation(submitProgramMutation(orgId));
  const [problem, setProblem] = useState<string | null>(null);

  if (!editing && data.plan) {
    return (
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted">
            Interview v{data.profile?.version} · {data.profile ? formatDate(data.profile.createdAt) : ""}
          </p>
          {canApprove ? (
            <Button size="sm" variant="outline" onPress={() => { setEditing(true); setStep(0); }}>
              Update answers
            </Button>
          ) : null}
        </div>
        <Plan plan={data.plan} />
      </div>
    );
  }
  if (!canApprove) return <p className="text-sm text-muted">A privacy officer or organization admin runs the programme interview.</p>;

  const q = questions[step];
  if (!q) return null;
  const value = state[q.id];
  const set = (v: string | string[]) => setState((s) => ({ ...s, [q.id]: v }));
  const last = step === questions.length - 1;
  const answered = value !== undefined && !(Array.isArray(value) && value.length === 0);

  return (
    <Card className="max-w-2xl">
      <Card.Header>
        <ProgressBar value={((step + 1) / questions.length) * 100} size="sm" aria-label="Progress">
          <ProgressBar.Track>
            <ProgressBar.Fill />
          </ProgressBar.Track>
        </ProgressBar>
        <p className="mt-3 text-xs text-muted">
          Question {step + 1} of {questions.length} · {q.refs.join(", ")}
        </p>
        <Card.Title className="text-lg">{q.text}</Card.Title>
      </Card.Header>
      <Card.Content className="flex flex-col gap-3">
        <FormMessage error={problem ?? (submit.isError ? toErrorMessage(submit.error) : null)} />
        <div role={q.kind === "multi" ? "group" : "radiogroup"} aria-label={q.text} className="flex flex-col gap-2">
          {q.kind === "multi"
            ? (q.options ?? []).map((o) => {
                const list = Array.isArray(value) ? value : [];
                return (
                  <Checkbox
                    key={o}
                    isSelected={list.includes(o)}
                    onChange={(on) => {
                      // "none" excludes the others and vice versa.
                      const next = on ? (o === "none" ? ["none"] : [...list.filter((x) => x !== "none"), o]) : list.filter((x) => x !== o);
                      set(next);
                    }}
                  >
                    <Checkbox.Control>
                      <Checkbox.Indicator />
                    </Checkbox.Control>
                    <Checkbox.Content>
                      <Label>{humanize(o)}</Label>
                    </Checkbox.Content>
                  </Checkbox>
                );
              })
            : (q.kind === "yes_no" ? ["yes", "no"] : (q.options ?? [])).map((o) => (
                <Button
                  key={o}
                  variant={value === o ? "primary" : "outline"}
                  aria-pressed={value === o}
                  onPress={() => set(o)}
                  className="justify-start"
                >
                  {humanize(o)}
                </Button>
              ))}
        </div>
        <div className="flex justify-between gap-2 pt-2">
          <Button variant="ghost" isDisabled={step === 0} onPress={() => setStep((s) => s - 1)}>
            Back
          </Button>
          {last ? (
            <Button
              variant="primary"
              isDisabled={!answered}
              isPending={submit.isPending}
              onPress={() => {
                try {
                  const answers = answersFromState(questions, state);
                  setProblem(null);
                  submit.mutate(answers as Parameters<typeof submit.mutate>[0], { onSuccess: () => setEditing(false) });
                } catch (e) {
                  setProblem(toErrorMessage(e));
                }
              }}
            >
              Build my programme
            </Button>
          ) : (
            <Button variant="primary" isDisabled={!answered} onPress={() => setStep((s) => s + 1)}>
              Next
            </Button>
          )}
        </div>
      </Card.Content>
    </Card>
  );
}

type PlanData = NonNullable<Awaited<ReturnType<typeof import("../../../server/functions/program/index.ts").getProgram>>["plan"]>;

function Plan({ plan }: { plan: PlanData }) {
  const applicable = plan.controls.filter((c) => c.applicable);
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <Card.Header>
          <Card.Title>Required policies</Card.Title>
          <Card.Description>Draft them all from Policies → “Draft required policies”.</Card.Description>
        </Card.Header>
        <Card.Content>
          <ul className="flex flex-col gap-2 text-sm">
            {plan.policies.map((p) => (
              <li key={p.code}>
                <span className="font-medium">{p.title}</span>
                <span className="block text-xs text-muted">
                  {p.reason} · {p.refs.join(", ")}
                </span>
              </li>
            ))}
          </ul>
        </Card.Content>
      </Card>
      <div className="flex flex-col gap-4">
        {plan.hints.length ? (
          <Card>
            <Card.Header>
              <Card.Title>Things to check</Card.Title>
            </Card.Header>
            <Card.Content>
              <ul className="flex flex-col gap-2 text-sm">
                {plan.hints.map((h) => (
                  <li key={h.code}>
                    {h.message} <span className="text-xs text-muted">{h.refs.join(", ")}</span>
                  </li>
                ))}
              </ul>
            </Card.Content>
          </Card>
        ) : null}
        <Card>
          <Card.Header>
            <Card.Title>Controls in scope</Card.Title>
            <Card.Description>
              {applicable.length} applicable, {plan.controls.length - applicable.length} not applicable. Manual decisions are kept.
            </Card.Description>
          </Card.Header>
          <Card.Content>
            <div className="flex flex-wrap gap-1">
              {plan.controls.map((c) => (
                <Chip key={c.code} size="sm" variant="soft" color={c.applicable ? "accent" : "default"}>
                  {c.code}
                </Chip>
              ))}
            </div>
          </Card.Content>
        </Card>
      </div>
    </div>
  );
}
