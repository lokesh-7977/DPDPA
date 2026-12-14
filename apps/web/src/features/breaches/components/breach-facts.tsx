import { useMutation } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { FormMessage } from "../../../components/feedback/index.tsx";
import { KeyValue, TextBlock } from "../../../components/data/index.tsx";
import { Button, Form, Input, Label, TextArea, TextField } from "../../../components/ui/index.ts";
import { toErrorMessage } from "../../../lib/errors/index.ts";
import { formatDateTime, formatNumber } from "../../../lib/formatters/index.ts";
import { updateBreachMutationOptions } from "../../../mutations/breaches/index.ts";
import type { BreachDetail } from "../../../types/api.ts";
import { useCan } from "../../auth/hooks/use-can.ts";
import type { BreachFactsInput } from "../schemas/index.ts";

type Breach = BreachDetail["breach"];

/** r.7(2)(b) report items: what the detailed report is drafted from. */
const TEXT_FIELDS = [
  ["description", "What happened", 10000],
  ["nature", "Nature", 2000],
  ["extent", "Extent", 2000],
  ["location", "Location", 1000],
  ["likelyImpact", "Likely impact", 4000],
  ["causeAndCircumstances", "Cause and circumstances", 10000],
  ["mitigation", "Mitigation", 10000],
  ["remedialMeasures", "Remedial measures", 10000],
  ["consequencesForPrincipals", "Consequences for Data Principals", 4000],
  ["safetyStepsForPrincipals", "Safety steps for Data Principals", 4000],
] as const satisfies readonly (readonly [keyof Breach & keyof BreachFactsInput, string, number])[];

export function BreachFacts({ orgId, breach }: { orgId: string; breach: Breach }) {
  const canWrite = useCan("data.write");
  const frozen = breach.status === "closed" || breach.status === "dismissed";
  const [editing, setEditing] = useState(false);
  const update = useMutation(updateBreachMutationOptions(orgId, breach.id));

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const patch: Record<string, string | number | null> = {};
    for (const [key] of TEXT_FIELDS) {
      const v = String(form.get(key) ?? "").trim();
      const next = v === "" ? (key === "description" ? breach.description : null) : v;
      if (next !== breach[key]) patch[key] = next;
    }
    const title = String(form.get("title") ?? "").trim();
    if (title && title !== breach.title) patch.title = title;
    const est = String(form.get("principalsAffectedEstimate") ?? "").trim();
    const estN = est === "" ? null : Number(est);
    if (estN !== breach.principalsAffectedEstimate && (estN === null || Number.isInteger(estN))) {
      patch.principalsAffectedEstimate = estN;
    }
    if (Object.keys(patch).length === 0) {
      setEditing(false);
      return;
    }
    update.mutate(patch as BreachFactsInput, { onSuccess: () => setEditing(false) });
  }

  if (!editing) {
    return (
      <div className="flex flex-col gap-4">
        <KeyValue
          items={[
            ["Became aware", formatDateTime(breach.awareAt)],
            ["Occurred", breach.occurredAt ? formatDateTime(breach.occurredAt) : null],
            [
              "Principals affected (estimate)",
              breach.principalsAffectedEstimate === null ? null : formatNumber(breach.principalsAffectedEstimate),
            ],
            ["Involves children", breach.involvesChildren ? "Yes" : "No"],
            ["Data categories", breach.dataCategories.length ? breach.dataCategories.join(", ") : null],
            ...TEXT_FIELDS.map(([k, label]) => [label, <TextBlock key={k} text={breach[k]} />] as const),
          ]}
        />
        {canWrite && !frozen ? (
          <Button size="sm" variant="outline" className="self-start" onPress={() => setEditing(true)}>
            Edit facts
          </Button>
        ) : null}
      </div>
    );
  }

  return (
    <Form onSubmit={onSubmit} className="flex flex-col gap-4">
      <FormMessage error={update.isError ? toErrorMessage(update.error) : null} />
      <TextField name="title" defaultValue={breach.title} fullWidth>
        <Label>Title</Label>
        <Input maxLength={300} />
      </TextField>
      <TextField
        name="principalsAffectedEstimate"
        type="number"
        defaultValue={breach.principalsAffectedEstimate?.toString() ?? ""}
        fullWidth
      >
        <Label>Principals affected (estimate)</Label>
        <Input min={0} />
      </TextField>
      {TEXT_FIELDS.map(([key, label, max]) => (
        <TextField key={key} name={key} defaultValue={breach[key] ?? ""} fullWidth>
          <Label>{label}</Label>
          <TextArea rows={key === "description" ? 5 : 3} maxLength={max} />
        </TextField>
      ))}
      <div className="flex gap-2">
        <Button type="submit" variant="primary" isPending={update.isPending}>
          Save
        </Button>
        <Button variant="ghost" onPress={() => setEditing(false)}>
          Cancel
        </Button>
      </div>
    </Form>
  );
}
