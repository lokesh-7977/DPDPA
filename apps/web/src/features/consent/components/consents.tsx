import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { ConfirmButton, DataTable, FormModal, StatusChip, type Column } from "../../../components/data/index.tsx";
import { FilterSelect } from "../../../components/data/filter-select.tsx";
import { FormMessage } from "../../../components/feedback/index.tsx";
import {
  Button,
  Description,
  FieldError,
  Form,
  Input,
  Label,
  ListBox,
  Select,
  TextField,
  buttonVariants,
} from "../../../components/ui/index.ts";
import { toErrorMessage } from "../../../lib/errors/index.ts";
import { formatDateTime, humanize } from "../../../lib/formatters/index.ts";
import { fieldErrors } from "../../../lib/validation/index.ts";
import { grantConsentMutation, withdrawConsentMutation } from "../../../mutations/consent/index.ts";
import { consentListQueryOptions, purposesQueryOptions } from "../../../queries/consent/index.ts";
import type { ApiConsent } from "../../../types/api.ts";
import { useCan } from "../../auth/hooks/use-can.ts";
import { CHANNELS, GrantConsentSchema, type ConsentListSearch } from "../schemas/index.ts";

/** Consent ledger: principal ids only (contact details live on the principal's page). */
export function ConsentsView({
  orgId,
  search,
  embedded = false,
}: {
  orgId: string;
  search: ConsentListSearch;
  /** On a principal page: no filters, paging or grant button (those belong to the ledger page). */
  embedded?: boolean;
}) {
  const from = "/consents/";
  const { data } = useSuspenseQuery(consentListQueryOptions(orgId, search));
  const { data: purposes } = useSuspenseQuery(purposesQueryOptions(orgId));
  const navigate = useNavigate({ from });
  const set = (patch: Partial<ConsentListSearch>) => navigate({ search: (p) => ({ ...p, before: undefined, ...patch }), replace: true });
  const canWrite = useCan("data.write");
  const withdraw = useMutation(withdrawConsentMutation(orgId));
  const purposeName = new Map(purposes.map((p) => [p.id, p.name]));

  const columns: Column<ApiConsent>[] = [
    {
      key: "principal",
      header: "Data Principal",
      cell: (c) => (
        <Link to="/principals/$principalId" params={{ principalId: c.principalId }} className="font-mono text-xs hover:underline">
          {c.principalId.slice(0, 8)}…
        </Link>
      ),
    },
    { key: "purpose", header: "Purpose", cell: (c) => purposeName.get(c.purposeId) ?? "—" },
    {
      key: "status",
      header: "Status",
      cell: (c) => <StatusChip status={c.withdrawnAt ? "withdrawn" : "granted"} tones={{ granted: "success", withdrawn: "default" }} />,
    },
    { key: "granted", header: "Granted", cell: (c) => formatDateTime(c.grantedAt) },
    { key: "how", header: "Channel · notice", cell: (c) => <span className="text-xs">{humanize(c.channel)} · {c.noticeVersion} · {c.language}</span> },
    ...(canWrite
      ? [
          {
            key: "act",
            header: "",
            cell: (c: ApiConsent) =>
              c.withdrawnAt ? null : (
                <ConfirmButton
                  label="Withdraw"
                  confirmLabel="Withdraw consent"
                  isPending={withdraw.isPending && withdraw.variables?.consentId === c.id}
                  onConfirm={() => withdraw.mutate({ consentId: c.id })}
                />
              ),
          },
        ]
      : []),
  ];

  return (
    <div className="flex flex-col gap-4">
      {!embedded ? (
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-wrap items-end gap-4">
          <FilterSelect
            label="Purpose"
            value={search.purposeId}
            options={purposes.map((p) => p.id)}
            optionLabel={(id) => purposeName.get(id) ?? id}
            onChange={(purposeId) => set({ purposeId })}
          />
          <FilterSelect label="Status" value={search.status} options={["granted", "withdrawn"] as const} onChange={(status) => set({ status })} />
        </div>
        {canWrite ? <GrantConsentButton orgId={orgId} /> : null}
      </div>
      ) : null}
      <FormMessage error={withdraw.isError ? toErrorMessage(withdraw.error) : null} />
      <DataTable rows={data.rows} columns={columns} rowKey={(c) => c.id} empty="No consents match" caption="Consents" />
      {!embedded && data.nextBefore ? (
        <Link from={from} search={(p) => ({ ...p, before: data.nextBefore ?? undefined })} className={`${buttonVariants({ variant: "outline", size: "sm" })} self-end`}>
          Older consents
        </Link>
      ) : null}
    </div>
  );
}

/** Record a consent given outside the customer's systems (staff / offline). */
export function GrantConsentButton({ orgId, principalId }: { orgId: string; principalId?: string }) {
  const { data: purposes } = useSuspenseQuery(purposesQueryOptions(orgId));
  const grant = useMutation(grantConsentMutation(orgId));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const active = purposes.filter((p) => p.active && p.legalBasis === "consent");
  return (
    <FormModal title="Record consent" triggerLabel="Record consent" triggerVariant="outline">
      {(close) => (
        <Form
          validationBehavior="aria"
          validationErrors={errors}
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            const parsed = GrantConsentSchema.safeParse({
              principalId: principalId ?? String(f.get("principalId") ?? "").trim(),
              purposeId: f.get("purposeId"),
              noticeVersion: String(f.get("noticeVersion") ?? "").trim() || undefined,
              language: String(f.get("language") ?? "").trim(),
              channel: f.get("channel"),
            });
            if (!parsed.success) return setErrors(fieldErrors(parsed.error));
            setErrors({});
            grant.mutate(parsed.data, { onSuccess: close });
          }}
          className="flex flex-col gap-3 pb-2"
        >
          <FormMessage error={grant.isError ? toErrorMessage(grant.error) : null} />
          {!principalId ? (
            <TextField name="principalId" isRequired fullWidth>
              <Label>Data Principal id</Label>
              <Input className="font-mono text-xs" />
              <FieldError />
            </TextField>
          ) : null}
          <Select name="purposeId" isRequired defaultSelectedKey={active[0]?.id}>
            <Label>Purpose</Label>
            <Select.Trigger>
              <Select.Value />
              <Select.Indicator />
            </Select.Trigger>
            <Select.Popover>
              <ListBox>
                {active.map((p) => (
                  <ListBox.Item key={p.id} id={p.id} textValue={p.name}>
                    {p.name}
                    <ListBox.ItemIndicator />
                  </ListBox.Item>
                ))}
              </ListBox>
            </Select.Popover>
          </Select>
          <div className="grid gap-3 sm:grid-cols-3">
            <TextField name="noticeVersion" isRequired fullWidth>
              <Label>Notice version</Label>
              <Input placeholder="2026-11-01" />
              <FieldError />
            </TextField>
            <TextField name="language" defaultValue="en-IN" isRequired fullWidth>
              <Label>Language</Label>
              <Input />
              <FieldError />
            </TextField>
            <Select name="channel" defaultSelectedKey="offline">
              <Label>Channel</Label>
              <Select.Trigger>
                <Select.Value />
                <Select.Indicator />
              </Select.Trigger>
              <Select.Popover>
                <ListBox>
                  {CHANNELS.filter((c) => c !== "consent_manager").map((c) => (
                    <ListBox.Item key={c} id={c} textValue={humanize(c)}>
                      {humanize(c)}
                      <ListBox.ItemIndicator />
                    </ListBox.Item>
                  ))}
                </ListBox>
              </Select.Popover>
            </Select>
          </div>
          <Description>Customer systems normally record consent through the API with a consents:write key.</Description>
          <Button type="submit" variant="primary" isPending={grant.isPending}>
            Record consent
          </Button>
        </Form>
      )}
    </FormModal>
  );
}
