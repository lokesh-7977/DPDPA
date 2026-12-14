import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { DataTable, FormModal, Pager, StatusChip, type Column } from "../../../components/data/index.tsx";
import { EnumSelect, fd, fdOrNull, Section } from "../../../components/data/fields.tsx";
import { FormMessage } from "../../../components/feedback/index.tsx";
import { Button, Description, Form, Input, Label, TextArea, TextField } from "../../../components/ui/index.ts";
import { toErrorMessage } from "../../../lib/errors/index.ts";
import { formatDate, humanize } from "../../../lib/formatters/index.ts";
import type { Paging } from "../../../lib/paging.ts";
import { endTransferMutation, recordTransferMutation } from "../../../mutations/records/index.ts";
import { transferListQueryOptions } from "../../../queries/records/index.ts";
import { activitiesQueryOptions, registersQueryOptions } from "../../../queries/ropa/index.ts";
import type { listTransfers } from "../../../server/functions/records/index.ts";
import { useCan } from "../../auth/hooks/use-can.ts";
import { foreignCountryProblem, splitCategories, TRANSFER_FLAG_LABEL } from "../utils/records.ts";

type TransferRow = Awaited<ReturnType<typeof listTransfers>>["rows"][number];
const NONE = "none";

export function TransferTable({ orgId, paging }: { orgId: string; paging: Paging }) {
  const { data } = useSuspenseQuery(transferListQueryOptions(orgId, paging));
  const canWrite = useCan("data.write");
  const end = useMutation(endTransferMutation(orgId));
  const columns: Column<TransferRow>[] = [
    {
      key: "recipient",
      header: "Recipient",
      cell: (t) => (
        <span>
          <span className="font-medium">{t.recipientName}</span>
          <span className="block text-xs text-muted">{t.country}</span>
        </span>
      ),
    },
    { key: "data", header: "Personal data", cell: (t) => t.dataCategories.join(", ") },
    { key: "purpose", header: "Purpose", cell: (t) => <span className="line-clamp-2">{t.purpose}</span> },
    { key: "period", header: "Period", cell: (t) => `${formatDate(t.startedOn)} – ${t.endedOn ? formatDate(t.endedOn) : "ongoing"}` },
    {
      key: "flags",
      header: "Flags",
      cell: (t) =>
        t.flags.length ? (
          <span className="flex flex-col gap-1">
            {t.flags.map((f) => (
              <StatusChip key={f} status={f} tones={{ restricted_country: "danger", sdf_localisation_check: "warning" }} label={TRANSFER_FLAG_LABEL[f] ?? humanize(f)} />
            ))}
          </span>
        ) : (
          "—"
        ),
    },
    ...(canWrite
      ? [
          {
            key: "end",
            header: "",
            cell: (t: TransferRow) =>
              t.active ? (
                <FormModal title="Record the end of this transfer" triggerLabel="End" triggerVariant="outline">
                  {(close) => (
                    <Form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const endedOn = fd(new FormData(e.currentTarget), "endedOn");
                        if (endedOn) end.mutate({ transferId: t.id, endedOn }, { onSuccess: close });
                      }}
                      className="flex flex-col gap-3 pb-2"
                    >
                      <FormMessage error={end.isError ? toErrorMessage(end.error) : null} />
                      <TextField name="endedOn" type="date" isRequired fullWidth>
                        <Label>Ended on</Label>
                        <Input />
                      </TextField>
                      <Button type="submit" variant="primary" isPending={end.isPending}>
                        Save
                      </Button>
                    </Form>
                  )}
                </FormModal>
              ) : null,
          },
        ]
      : []),
  ];
  return (
    <div className="flex flex-col gap-3">
      <DataTable rows={data.rows} columns={columns} rowKey={(t) => t.id} empty="No transfers recorded" caption="Transfers abroad" />
      <Pager limit={paging.limit} offset={paging.offset} hasMore={data.rows.length === paging.limit} linkProps={(offset) => ({ to: "/transfers", search: { ...paging, offset } })} />
    </div>
  );
}

/** Recipients abroad with no recorded transfer, and countries restricted under s.16(1). */
export function TransferWatchlist({ orgId, paging }: { orgId: string; paging: Paging }) {
  const { data } = useSuspenseQuery(transferListQueryOptions(orgId, paging));
  const active = data.restricted.filter((r) => !r.liftedOn);
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Section title="Recipients abroad without a recorded transfer">
        {data.unregistered.length === 0 ? (
          <p className="text-sm text-muted">None.</p>
        ) : (
          <ul className="flex flex-col gap-1 text-sm">
            {data.unregistered.map((r) => (
              <li key={r.id}>
                {r.name} <span className="text-xs text-muted">{humanize(r.role)} · {r.country}</span>
              </li>
            ))}
          </ul>
        )}
      </Section>
      <Section title="Restricted countries (s.16(1))">
        {active.length === 0 ? (
          <p className="text-sm text-muted">No country is restricted by notification.</p>
        ) : (
          <ul className="flex flex-col gap-1 text-sm">
            {active.map((r) => (
              <li key={r.id}>
                <span className="font-medium">{r.country}</span> <span className="text-xs text-muted">{r.notification} · from {formatDate(r.effectiveFrom)}</span>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </div>
  );
}

export function RecordTransferButton({ orgId }: { orgId: string }) {
  const { data: reg } = useSuspenseQuery(registersQueryOptions(orgId));
  const { data: activities } = useSuspenseQuery(activitiesQueryOptions(orgId));
  const record = useMutation(recordTransferMutation(orgId));
  const [problem, setProblem] = useState<string | null>(null);
  const abroad = reg.recipients.filter((r) => r.country !== "IN");
  if (!useCan("data.write")) return null;
  return (
    <FormModal title="Record a transfer abroad" triggerLabel="Record transfer">
      {(close) =>
        abroad.length === 0 ? (
          <p className="pb-2 text-sm text-muted">Add the recipient outside India in the ROPA registers first.</p>
        ) : (
          <Form
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              const country = fd(f, "country").toUpperCase();
              const dataCategories = splitCategories(fd(f, "dataCategories"));
              const activity = fd(f, "activityId");
              const p =
                (country ? foreignCountryProblem(country) : null) ??
                (dataCategories.length === 0 ? "List the personal data sent" : null) ??
                (!fd(f, "purpose") ? "Describe the purpose" : null) ??
                (!fd(f, "startedOn") ? "Enter the start date" : null);
              setProblem(p);
              if (p) return;
              record.mutate(
                {
                  recipientId: fd(f, "recipientId"),
                  activityId: activity && activity !== NONE ? activity : null,
                  ...(country ? { country } : {}),
                  dataCategories,
                  purpose: fd(f, "purpose"),
                  safeguards: fdOrNull(f, "safeguards"),
                  startedOn: fd(f, "startedOn"),
                },
                { onSuccess: close },
              );
            }}
            className="flex flex-col gap-3 pb-2"
          >
            <FormMessage error={problem ?? (record.isError ? toErrorMessage(record.error) : null)} />
            <EnumSelect
              name="recipientId"
              label="Recipient"
              options={abroad.map((r) => r.id)}
              optionLabel={(id) => {
                const r = abroad.find((x) => x.id === id);
                return r ? `${r.name} (${r.country})` : id;
              }}
            />
            <EnumSelect
              name="activityId"
              label="Processing activity"
              options={[NONE, ...activities.map((a) => a.id)]}
              optionLabel={(id) => (id === NONE ? "Not linked" : (activities.find((a) => a.id === id)?.name ?? id))}
              defaultValue={NONE}
            />
            <TextField name="country" fullWidth>
              <Label>Destination country</Label>
              <Input maxLength={2} placeholder="US" />
              <Description>Leave empty to use the recipient's country.</Description>
            </TextField>
            <TextField name="dataCategories" isRequired fullWidth>
              <Label>Personal data sent</Label>
              <Input placeholder="email, phone, order history" />
              <Description>Comma separated.</Description>
            </TextField>
            <TextField name="purpose" isRequired fullWidth>
              <Label>Purpose</Label>
              <TextArea rows={2} maxLength={2000} />
            </TextField>
            <TextField name="safeguards" fullWidth>
              <Label>Safeguards</Label>
              <TextArea rows={2} maxLength={4000} />
            </TextField>
            <TextField name="startedOn" type="date" isRequired fullWidth>
              <Label>Started on</Label>
              <Input />
            </TextField>
            <Button type="submit" variant="primary" isPending={record.isPending}>
              Record
            </Button>
          </Form>
        )
      }
    </FormModal>
  );
}
