import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { DataTable, FormModal, StatusChip, type Column } from "../../../components/data/index.tsx";
import { FilterSelect } from "../../../components/data/filter-select.tsx";
import { FormMessage } from "../../../components/feedback/index.tsx";
import {
  Button,
  Checkbox,
  FieldError,
  Form,
  Label,
  ListBox,
  Select,
  TextArea,
  TextField,
  buttonVariants,
} from "../../../components/ui/index.ts";
import { toErrorMessage } from "../../../lib/errors/index.ts";
import { formatDate } from "../../../lib/formatters/index.ts";
import { findingStatusMutationOptions } from "../../../mutations/remediation/index.ts";
import { findingListQueryOptions } from "../../../queries/remediation/index.ts";
import type { ApiFinding } from "../../../types/api.ts";
import { useCan } from "../../auth/hooks/use-can.ts";
import { FINDING_STATUS_LABEL, FINDING_STATUS_TONES, SEVERITY_TONES } from "../constants/index.ts";
import type { FindingListSearch } from "../schemas/index.ts";
import { findingNeedsNote, findingTargets, FINDING_STATUSES, SEVERITIES, type FindingStatus } from "../utils/rules.ts";
import { CreateTaskButton } from "./tasks.tsx";

/** Code findings from CI / GitHub scans: triage, and turn into remediation tasks. */
export function FindingsView({ orgId, search }: { orgId: string; search: FindingListSearch }) {
  const { data } = useSuspenseQuery(findingListQueryOptions(orgId, search));
  const navigate = useNavigate({ from: "/findings/" });
  const set = (patch: Partial<FindingListSearch>) =>
    navigate({ search: (p) => ({ ...p, before: undefined, ...patch }), replace: true });
  const canWrite = useCan("data.write");
  const canApprove = useCan("data.approve");
  const targets = findingTargets({ canWrite, canApprove });
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const assetName = new Map(data.assets.map((a) => [a.id, a.name]));
  const assetIds = data.assets.map((a) => a.id);

  const toggle = (id: string, on: boolean) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });

  const columns: Column<ApiFinding>[] = [
    ...(canWrite
      ? [
          {
            key: "pick",
            header: "",
            className: "w-8",
            cell: (f: ApiFinding) => (
              <Checkbox aria-label={`Select ${f.title}`} isSelected={selected.has(f.id)} onChange={(on) => toggle(f.id, on)}>
                <Checkbox.Control>
                  <Checkbox.Indicator />
                </Checkbox.Control>
              </Checkbox>
            ),
          },
        ]
      : []),
    {
      key: "finding",
      header: "Finding",
      cell: (f) => (
        <div className="min-w-0">
          <p className="font-medium">{f.title}</p>
          <p className="truncate text-xs text-muted">
            {assetName.get(f.assetId) ?? "Repository"}
            {f.location.filePath ? ` · ${f.location.filePath}${f.location.line ? `:${f.location.line}` : ""}` : ""}
          </p>
          {f.evidence.dataElements.length ? (
            <p className="text-xs text-muted">Data: {f.evidence.dataElements.slice(0, 6).join(", ")}</p>
          ) : null}
        </div>
      ),
    },
    { key: "sev", header: "Severity", cell: (f) => <StatusChip status={f.severity} tones={SEVERITY_TONES} /> },
    {
      key: "status",
      header: "Status",
      cell: (f) => <StatusChip status={f.status} tones={FINDING_STATUS_TONES} label={FINDING_STATUS_LABEL[f.status]} />,
    },
    { key: "controls", header: "Controls", cell: (f) => <span className="text-xs">{f.controls.join(", ") || "—"}</span> },
    { key: "seen", header: "Last seen", cell: (f) => formatDate(f.lastSeenAt) },
    ...(targets.length
      ? [{ key: "act", header: "", cell: (f: ApiFinding) => <StatusAction orgId={orgId} finding={f} targets={targets} /> }]
      : []),
  ];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-wrap items-end gap-4">
          <FilterSelect
            label="Repository"
            value={search.assetId}
            options={assetIds}
            optionLabel={(id) => assetName.get(id) ?? id}
            onChange={(assetId) => set({ assetId })}
          />
          <FilterSelect
            label="Status"
            value={search.status}
            options={FINDING_STATUSES}
            optionLabel={(s) => FINDING_STATUS_LABEL[s] ?? s}
            onChange={(status) => set({ status })}
          />
          <FilterSelect label="Severity" value={search.severity} options={SEVERITIES} onChange={(severity) => set({ severity })} />
        </div>
        {selected.size > 0 ? <CreateTaskButton orgId={orgId} findingIds={[...selected]} /> : null}
      </div>
      <DataTable rows={data.rows} columns={columns} rowKey={(f) => f.id} empty="No findings match" caption="Code findings" />
      {data.nextBefore ? (
        <Link
          from="/findings/"
          search={(p) => ({ ...p, before: data.nextBefore ?? undefined })}
          className={`${buttonVariants({ variant: "outline", size: "sm" })} self-end`}
        >
          Older findings
        </Link>
      ) : null}
    </div>
  );
}

function StatusAction({ orgId, finding, targets }: { orgId: string; finding: ApiFinding; targets: FindingStatus[] }) {
  const change = useMutation(findingStatusMutationOptions(orgId));
  const [to, setTo] = useState<FindingStatus>(finding.status);
  const [errors, setErrors] = useState<Record<string, string>>({});
  return (
    <FormModal title="Change status" triggerLabel="Status" triggerVariant="outline">
      {(close) => (
        <Form
          validationBehavior="aria"
          validationErrors={errors}
          onSubmit={(e) => {
            e.preventDefault();
            const note = String(new FormData(e.currentTarget).get("note") ?? "").trim();
            if (findingNeedsNote(to) && !note) return setErrors({ note: "A justification is required" });
            setErrors({});
            change.mutate({ findingId: finding.id, status: to, ...(note ? { note } : {}) }, { onSuccess: close });
          }}
          className="flex flex-col gap-3 pb-2"
        >
          <FormMessage error={change.isError ? toErrorMessage(change.error) : null} />
          <Select selectedKey={to} onSelectionChange={(k) => {
            const s = targets.find((t) => t === k);
            if (s) setTo(s);
          }}>
            <Label>Status</Label>
            <Select.Trigger>
              <Select.Value />
              <Select.Indicator />
            </Select.Trigger>
            <Select.Popover>
              <ListBox>
                {targets.map((s) => (
                  <ListBox.Item key={s} id={s} textValue={FINDING_STATUS_LABEL[s] ?? s}>
                    {FINDING_STATUS_LABEL[s]}
                    <ListBox.ItemIndicator />
                  </ListBox.Item>
                ))}
              </ListBox>
            </Select.Popover>
          </Select>
          <TextField name="note" isRequired={findingNeedsNote(to)} fullWidth>
            <Label>{findingNeedsNote(to) ? "Justification" : "Note"}</Label>
            <TextArea rows={3} maxLength={1000} />
            <FieldError />
          </TextField>
          <Button type="submit" variant="primary" isPending={change.isPending}>
            Save
          </Button>
        </Form>
      )}
    </FormModal>
  );
}
