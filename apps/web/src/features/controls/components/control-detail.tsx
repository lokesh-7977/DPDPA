import { useMutation, useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { FormMessage } from "../../../components/feedback/index.tsx";
import { KeyValue, StatusChip, TextBlock } from "../../../components/data/index.tsx";
import {
  Button,
  Card,
  Checkbox,
  Description,
  FieldError,
  Form,
  Input,
  Label,
  ListBox,
  Select,
  TextArea,
  TextField,
} from "../../../components/ui/index.ts";
import { toErrorMessage } from "../../../lib/errors/index.ts";
import { formatDate } from "../../../lib/formatters/index.ts";
import {
  controlSettingsMutationOptions,
  reviewControlMutationOptions,
  scopingMutationOptions,
} from "../../../mutations/controls/index.ts";
import { controlQueryOptions } from "../../../queries/controls/index.ts";
import { usersQueryOptions } from "../../../queries/users/options.ts";
import type { ControlDetail, ControlFramework } from "../../../types/api.ts";
import { useCan } from "../../auth/hooks/use-can.ts";
import { useAuthUserId } from "../../auth/hooks/use-session.ts";
import { CHECK_TONES, CONTROL_STATUS_LABEL, CONTROL_STATUS_TONES, FRAMEWORK_LABEL } from "../constants/index.ts";
import { canReview, CadenceSchema } from "../utils/rules.ts";
import { AddEvidence, EvidenceList } from "./control-evidence.tsx";

type Control = ControlDetail["control"];

export function ControlDetailView({ orgId, framework, code }: { orgId: string; framework: ControlFramework; code: string }) {
  const { data } = useSuspenseQuery(controlQueryOptions(orgId, framework, code));
  const { control: c, evidence } = data;
  const k = { orgId, framework, code };
  const canWrite = useCan("data.write");
  const canApprove = useCan("data.approve");
  const meId = useAuthUserId();
  const review = useMutation(reviewControlMutationOptions(k));

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-2">
        <p className="text-sm text-muted">
          {FRAMEWORK_LABEL[c.framework]} · {c.code}
        </p>
        <h1 className="text-2xl font-semibold tracking-tight">{c.title}</h1>
        <div className="flex flex-wrap items-center gap-2">
          <StatusChip status={c.status} tones={CONTROL_STATUS_TONES} label={CONTROL_STATUS_LABEL[c.status]} />
          {c.check ? <StatusChip status={c.check.result} tones={CHECK_TONES} label={`Check: ${c.check.result.replace("_", " ")}`} /> : null}
          {c.reviewOverdue ? <StatusChip status="overdue" tones={{ overdue: "danger" }} label="Review overdue" /> : null}
        </div>
        {c.check?.reason ? <p className="text-sm text-muted">{c.check.reason}</p> : null}
      </header>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <Card.Header>
            <Card.Title>Evidence</Card.Title>
            <Card.Description>Met needs current accepted evidence and no failing automatic check.</Card.Description>
          </Card.Header>
          <Card.Content className="flex flex-col gap-4">
            {c.evidenceGuidance ? (
              <div className="rounded-lg bg-surface-secondary p-3 text-sm">
                <p className="mb-1 text-xs font-medium uppercase tracking-wide text-muted">What counts as evidence</p>
                <TextBlock text={c.evidenceGuidance} />
              </div>
            ) : null}
            <EvidenceList k={k} evidence={evidence} meId={meId} canApprove={canApprove} />
            {canWrite && c.applicable ? <AddEvidence k={k} /> : null}
          </Card.Content>
        </Card>

        <div className="flex flex-col gap-4">
          <Card>
            <Card.Header>
              <Card.Title>Review</Card.Title>
            </Card.Header>
            <Card.Content className="flex flex-col gap-3">
              <KeyValue
                items={[
                  ["Every", `${c.reviewEveryDays} days`],
                  ["Last reviewed", c.lastReviewedAt ? formatDate(c.lastReviewedAt) : null],
                  ["Next review", c.nextReviewAt ? formatDate(c.nextReviewAt) : null],
                ]}
              />
              <FormMessage error={review.isError ? toErrorMessage(review.error) : null} />
              {canReview(c, meId, canApprove) ? (
                <Button size="sm" variant="outline" isPending={review.isPending} onPress={() => review.mutate()} className="self-start">
                  Confirm review
                </Button>
              ) : null}
            </Card.Content>
          </Card>
          {canApprove ? <SettingsCard orgId={orgId} control={c} /> : null}
          {canApprove ? <ScopingCard orgId={orgId} control={c} /> : null}
          <Card>
            <Card.Header>
              <Card.Title>Objective</Card.Title>
            </Card.Header>
            <Card.Content className="flex flex-col gap-3 text-sm">
              <TextBlock text={c.objective} />
              {c.provisions.length ? (
                <ul className="flex flex-col gap-1 text-xs text-muted">
                  {c.provisions.map((p) => (
                    <li key={`${p.framework}-${p.ref}`}>
                      {p.ref} — {p.title}
                      {p.effectiveFrom ? ` (from ${formatDate(p.effectiveFrom)})` : ""}
                    </li>
                  ))}
                </ul>
              ) : null}
            </Card.Content>
          </Card>
        </div>
      </div>
    </div>
  );
}

function SettingsCard({ orgId, control: c }: { orgId: string; control: Control }) {
  const k = { orgId, framework: c.framework, code: c.code };
  const save = useMutation(controlSettingsMutationOptions(k));
  // DPO / admin have members.read; the list is cached and shared with the members page.
  const members = useQuery(usersQueryOptions(orgId));
  const [owner, setOwner] = useState<string>(c.ownerUserId ?? "none");
  const [approval, setApproval] = useState(c.approvalRequired);
  const [errors, setErrors] = useState<Record<string, string>>({});

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const days = Number(new FormData(e.currentTarget).get("reviewEveryDays"));
    if (!CadenceSchema.safeParse(days).success) return setErrors({ reviewEveryDays: "Between 7 and 730 days" });
    setErrors({});
    const ownerUserId = owner === "none" ? null : owner;
    const patch = {
      ...(ownerUserId !== c.ownerUserId ? { ownerUserId } : {}),
      ...(days !== c.reviewEveryDays ? { reviewEveryDays: days } : {}),
      ...(approval !== c.approvalRequired ? { approvalRequired: approval } : {}),
    };
    if (Object.keys(patch).length) save.mutate(patch);
  }

  return (
    <Card>
      <Card.Header>
        <Card.Title>Settings</Card.Title>
      </Card.Header>
      <Card.Content>
        <Form validationBehavior="aria" validationErrors={errors} onSubmit={onSubmit} className="flex flex-col gap-3">
          <FormMessage error={save.isError ? toErrorMessage(save.error) : null} success={save.isSuccess ? "Saved" : null} />
          <Select selectedKey={owner} onSelectionChange={(key) => typeof key === "string" && setOwner(key)}>
            <Label>Owner</Label>
            <Select.Trigger>
              <Select.Value />
              <Select.Indicator />
            </Select.Trigger>
            <Select.Popover>
              <ListBox>
                <ListBox.Item id="none" textValue="No owner">
                  No owner
                  <ListBox.ItemIndicator />
                </ListBox.Item>
                {(members.data ?? []).map((m) => (
                  <ListBox.Item key={m.userId} id={m.userId} textValue={m.name}>
                    {m.name}
                    <ListBox.ItemIndicator />
                  </ListBox.Item>
                ))}
              </ListBox>
            </Select.Popover>
          </Select>
          <TextField name="reviewEveryDays" type="number" defaultValue={String(c.reviewEveryDays)} fullWidth>
            <Label>Review every (days)</Label>
            <Input min={7} max={730} />
            <FieldError />
          </TextField>
          <Checkbox isSelected={approval} onChange={setApproval}>
            <Checkbox.Control>
              <Checkbox.Indicator />
            </Checkbox.Control>
            <Checkbox.Content>
              <Label>Evidence needs approval</Label>
            </Checkbox.Content>
          </Checkbox>
          <Button type="submit" size="sm" variant="primary" isPending={save.isPending} className="self-start">
            Save settings
          </Button>
        </Form>
      </Card.Content>
    </Card>
  );
}

function ScopingCard({ orgId, control: c }: { orgId: string; control: Control }) {
  const scope = useMutation(scopingMutationOptions(orgId, c.id));
  const [errors, setErrors] = useState<Record<string, string>>({});
  if (!c.applicable) {
    return (
      <Card>
        <Card.Header>
          <Card.Title>Scope</Card.Title>
          <Card.Description>Marked not applicable.</Card.Description>
        </Card.Header>
        <Card.Content>
          <FormMessage error={scope.isError ? toErrorMessage(scope.error) : null} />
          <Button size="sm" variant="outline" isPending={scope.isPending} onPress={() => scope.mutate({ applicable: true })}>
            Make applicable
          </Button>
        </Card.Content>
      </Card>
    );
  }
  return (
    <Card>
      <Card.Header>
        <Card.Title>Scope</Card.Title>
      </Card.Header>
      <Card.Content>
        <Form
          validationBehavior="aria"
          validationErrors={errors}
          onSubmit={(e) => {
            e.preventDefault();
            const justification = String(new FormData(e.currentTarget).get("justification") ?? "").trim();
            if (!justification) return setErrors({ justification: "Say why it does not apply" });
            setErrors({});
            scope.mutate({ applicable: false, justification });
          }}
          className="flex flex-col gap-3"
        >
          <FormMessage error={scope.isError ? toErrorMessage(scope.error) : null} />
          <TextField name="justification" fullWidth>
            <Label>Not applicable because</Label>
            <TextArea rows={2} maxLength={1000} />
            <Description>Overrides the programme interview.</Description>
            <FieldError />
          </TextField>
          <Button type="submit" size="sm" variant="outline" isPending={scope.isPending} className="self-start">
            Mark not applicable
          </Button>
        </Form>
      </Card.Content>
    </Card>
  );
}
