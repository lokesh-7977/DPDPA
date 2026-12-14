import { useInfiniteQuery, useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ConfirmButton, DataTable, FormModal, StatusChip, type Column } from "../../../components/data/index.tsx";
import { FormMessage } from "../../../components/feedback/index.tsx";
import {
  Alert,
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
  TextField,
} from "../../../components/ui/index.ts";
import { ROLE_LABELS } from "../../../lib/constants/index.ts";
import { toErrorMessage } from "../../../lib/errors/index.ts";
import { formatDate, formatDateTime, humanize } from "../../../lib/formatters/index.ts";
import { fieldErrors } from "../../../lib/validation/index.ts";
import {
  createApiKeyMutation,
  resendInvitationMutation,
  revokeApiKeyMutation,
  revokeInvitationMutation,
  updateOrgMutation,
} from "../../../mutations/admin/index.ts";
import {
  apiKeysQueryOptions,
  auditQueryOptions,
  invitationsQueryOptions,
  organizationQueryOptions,
} from "../../../queries/admin/index.ts";
import { listApiKeys, listInvitations, verifyAudit } from "../../../server/functions/admin/index.ts";
import { useCan } from "../../auth/hooks/use-can.ts";
import {
  API_KEY_SCOPES,
  ApiKeyCreateSchema,
  OrgSettingsSchema,
  SCOPE_LABEL,
  THIRD_SCHEDULE_CLASSES,
} from "../schemas/index.ts";

type Invitation = Awaited<ReturnType<typeof listInvitations>>[number];
type ApiKey = Awaited<ReturnType<typeof listApiKeys>>[number];

/** Organization profile: DPO / grievance contacts (r.9), response period (r.14(3)), SDF, Third Schedule. */
export function OrgSettingsForm({ orgId }: { orgId: string }) {
  const { data: org } = useSuspenseQuery(organizationQueryOptions(orgId));
  const canManage = useCan("org.manage");
  const save = useMutation(updateOrgMutation(orgId));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSdf, setIsSdf] = useState(org.isSdf);
  const [klass, setKlass] = useState<string>(org.thirdScheduleClass ?? "none");

  return (
    <Form
      validationBehavior="aria"
      validationErrors={errors}
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const opt = (k: string) => String(f.get(k) ?? "").trim() || null;
        const parsed = OrgSettingsSchema.safeParse({
          name: String(f.get("name") ?? "").trim(),
          legalName: opt("legalName"),
          dpoName: opt("dpoName"),
          dpoEmail: opt("dpoEmail"),
          grievanceEmail: opt("grievanceEmail"),
          rightsResponseDays: Number(f.get("rightsResponseDays")),
          rightsIdentifierHint: opt("rightsIdentifierHint"),
          isSdf,
          thirdScheduleClass: klass === "none" ? null : klass,
        });
        if (!parsed.success) return setErrors(fieldErrors(parsed.error));
        setErrors({});
        save.mutate(parsed.data);
      }}
      className="flex max-w-2xl flex-col gap-4"
    >
      <FormMessage error={save.isError ? toErrorMessage(save.error) : null} success={save.isSuccess ? "Saved" : null} />
      <div className="grid gap-3 sm:grid-cols-2">
        <TextField name="name" defaultValue={org.name} isReadOnly={!canManage} fullWidth>
          <Label>Name</Label>
          <Input maxLength={200} />
          <FieldError />
        </TextField>
        <TextField name="legalName" defaultValue={org.legalName ?? ""} isReadOnly={!canManage} fullWidth>
          <Label>Legal name</Label>
          <Input maxLength={300} />
        </TextField>
        <TextField name="dpoName" defaultValue={org.dpoName ?? ""} isReadOnly={!canManage} fullWidth>
          <Label>DPO / contact person (r.9)</Label>
          <Input maxLength={200} />
        </TextField>
        <TextField name="dpoEmail" type="email" defaultValue={org.dpoEmail ?? ""} isReadOnly={!canManage} fullWidth>
          <Label>DPO email</Label>
          <Input />
          <FieldError />
        </TextField>
        <TextField name="grievanceEmail" type="email" defaultValue={org.grievanceEmail ?? ""} isReadOnly={!canManage} fullWidth>
          <Label>Grievance email (s.8(10))</Label>
          <Input />
          <FieldError />
        </TextField>
        <TextField name="rightsResponseDays" type="number" defaultValue={String(org.rightsResponseDays)} isReadOnly={!canManage} fullWidth>
          <Label>Respond to rights requests within (days)</Label>
          <Input min={1} max={90} />
          <FieldError />
        </TextField>
      </div>
      <TextField name="rightsIdentifierHint" defaultValue={org.rightsIdentifierHint ?? ""} isReadOnly={!canManage} fullWidth>
        <Label>Identifier hint on the public rights form</Label>
        <Input maxLength={300} />
        <Description>For example: &quot;Your customer number from any invoice&quot;.</Description>
      </TextField>
      <Select selectedKey={klass} isDisabled={!canManage} onSelectionChange={(k) => typeof k === "string" && setKlass(k)}>
        <Label>Third Schedule class (3-year inactivity erasure)</Label>
        <Select.Trigger>
          <Select.Value />
          <Select.Indicator />
        </Select.Trigger>
        <Select.Popover>
          <ListBox>
            <ListBox.Item id="none" textValue="Not applicable">
              Not applicable
              <ListBox.ItemIndicator />
            </ListBox.Item>
            {THIRD_SCHEDULE_CLASSES.map((c) => (
              <ListBox.Item key={c} id={c} textValue={humanize(c)}>
                {humanize(c)}
                <ListBox.ItemIndicator />
              </ListBox.Item>
            ))}
          </ListBox>
        </Select.Popover>
      </Select>
      <Checkbox isSelected={isSdf} isDisabled={!canManage} onChange={setIsSdf}>
        <Checkbox.Control>
          <Checkbox.Indicator />
        </Checkbox.Control>
        <Checkbox.Content>
          <Label>Notified as a Significant Data Fiduciary (s.10)</Label>
        </Checkbox.Content>
      </Checkbox>
      {canManage ? (
        <Button type="submit" variant="primary" isPending={save.isPending} className="self-start">
          Save
        </Button>
      ) : (
        <p className="text-sm text-muted">Only the organization admin can change these.</p>
      )}
    </Form>
  );
}

export function PendingInvitations({ orgId }: { orgId: string }) {
  const { data } = useSuspenseQuery(invitationsQueryOptions(orgId));
  const resend = useMutation(resendInvitationMutation(orgId));
  const revoke = useMutation(revokeInvitationMutation(orgId));
  if (data.length === 0) return null;
  const columns: Column<Invitation>[] = [
    { key: "email", header: "Invited", cell: (i) => i.email },
    { key: "role", header: "Role", cell: (i) => ROLE_LABELS[i.role] },
    { key: "exp", header: "Expires", cell: (i) => formatDate(i.expiresAt) },
    {
      key: "act",
      header: "",
      cell: (i) => (
        <span className="flex gap-2">
          <Button size="sm" variant="ghost" isPending={resend.isPending && resend.variables === i.id} onPress={() => resend.mutate(i.id)}>
            Resend
          </Button>
          <ConfirmButton label="Revoke" confirmLabel="Revoke invitation" isPending={revoke.isPending} onConfirm={() => revoke.mutate(i.id)} />
        </span>
      ),
    },
  ];
  return (
    <div className="flex flex-col gap-2">
      <h2 className="text-sm font-medium">Pending invitations</h2>
      <FormMessage
        error={resend.isError ? toErrorMessage(resend.error) : revoke.isError ? toErrorMessage(revoke.error) : null}
        success={resend.data ? (resend.data.emailSent ? "Invitation sent again" : "Email could not be sent; try later") : null}
      />
      <DataTable rows={data} columns={columns} rowKey={(i) => i.id} caption="Pending invitations" />
    </div>
  );
}

export function ApiKeysView({ orgId }: { orgId: string }) {
  const { data } = useSuspenseQuery(apiKeysQueryOptions(orgId));
  const revoke = useMutation(revokeApiKeyMutation(orgId));
  const columns: Column<ApiKey>[] = [
    {
      key: "name",
      header: "Key",
      cell: (k) => (
        <div>
          <p className="font-medium">{k.name}</p>
          <code className="text-xs text-muted">{k.prefix}…</code>
        </div>
      ),
    },
    { key: "scopes", header: "Scopes", cell: (k) => <span className="text-xs">{k.scopes.join(", ")}</span> },
    { key: "used", header: "Last used", cell: (k) => (k.lastUsedAt ? formatDateTime(k.lastUsedAt) : "Never") },
    { key: "exp", header: "Expires", cell: (k) => (k.expiresAt ? formatDate(k.expiresAt) : "No expiry") },
    {
      key: "act",
      header: "",
      cell: (k) => <ConfirmButton label="Revoke" confirmLabel="Revoke key" isPending={revoke.isPending} onConfirm={() => revoke.mutate(k.id)} />,
    },
  ];
  return (
    <div className="flex flex-col gap-3">
      <FormMessage error={revoke.isError ? toErrorMessage(revoke.error) : null} />
      <DataTable rows={data} columns={columns} rowKey={(k) => k.id} empty="No API keys" caption="API keys" />
    </div>
  );
}

export function CreateApiKeyButton({ orgId }: { orgId: string }) {
  return (
    <FormModal title="New API key" triggerLabel="New key">
      {() => <CreateApiKeyForm orgId={orgId} />}
    </FormModal>
  );
}

/** Mounted only inside the dialog: closing it unmounts the mutation and (gcTime 0) drops the secret. */
function CreateApiKeyForm({ orgId }: { orgId: string }) {
  const create = useMutation(createApiKeyMutation(orgId));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [scopes, setScopes] = useState<ReadonlySet<(typeof API_KEY_SCOPES)[number]>>(new Set());

  if (create.data) {
    return (
      <div className="flex flex-col gap-3 pb-2">
        <Alert status="warning">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>Copy the key now</Alert.Title>
            <Alert.Description>It is shown only once. Store it in your CI or secret manager.</Alert.Description>
          </Alert.Content>
        </Alert>
        <TextField value={create.data.key} isReadOnly fullWidth aria-label="API key">
          <Input className="font-mono text-xs" onFocus={(e) => e.currentTarget.select()} />
        </TextField>
      </div>
    );
  }

  return (
    <Form
      validationBehavior="aria"
      validationErrors={errors}
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const days = String(f.get("expiresInDays") ?? "").trim();
        const parsed = ApiKeyCreateSchema.safeParse({
          name: f.get("name"),
          scopes: [...scopes],
          ...(days ? { expiresInDays: Number(days) } : {}),
        });
        if (!parsed.success) return setErrors(fieldErrors(parsed.error));
        setErrors({});
        create.mutate(parsed.data);
      }}
      className="flex flex-col gap-3 pb-2"
    >
      <FormMessage error={create.isError ? toErrorMessage(create.error) : errors.scopes ?? null} />
      <TextField name="name" isRequired fullWidth>
        <Label>Name</Label>
        <Input maxLength={100} placeholder="GitHub Actions – payments-api" />
        <FieldError />
      </TextField>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-medium">Scopes</legend>
        {API_KEY_SCOPES.map((s) => (
          <Checkbox
            key={s}
            isSelected={scopes.has(s)}
            onChange={(on) =>
              setScopes((prev) => {
                const next = new Set(prev);
                if (on) next.add(s);
                else next.delete(s);
                return next;
              })
            }
          >
            <Checkbox.Control>
              <Checkbox.Indicator />
            </Checkbox.Control>
            <Checkbox.Content>
              <Label>
                {SCOPE_LABEL[s]} <code className="text-xs text-muted">{s}</code>
              </Label>
            </Checkbox.Content>
          </Checkbox>
        ))}
      </fieldset>
      <TextField name="expiresInDays" type="number" fullWidth>
        <Label>Expires after (days)</Label>
        <Input min={1} max={730} />
        <Description>Empty = no expiry. 1 to 730.</Description>
        <FieldError />
      </TextField>
      <Button type="submit" variant="primary" isPending={create.isPending}>
        Create key
      </Button>
    </Form>
  );
}

/** Hash-chained audit trail (no personal data in it), with chain verification. */
export function AuditView({ orgId }: { orgId: string }) {
  const q = useInfiniteQuery(auditQueryOptions(orgId));
  const verify = useMutation({ mutationFn: () => verifyAudit({ data: { orgId } }) });
  const rows = q.data?.pages.flatMap((p) => p.items) ?? [];
  return (
    <div className="flex flex-col gap-4">
      <Card>
        <Card.Content className="flex flex-wrap items-center gap-3">
          <Button size="sm" variant="outline" isPending={verify.isPending} onPress={() => verify.mutate()}>
            Verify chain
          </Button>
          {verify.data ? (
            verify.data.valid ? (
              <StatusChip status="ok" tones={{ ok: "success" }} label={`Intact · ${verify.data.entries} entries`} />
            ) : (
              <StatusChip status="bad" tones={{ bad: "danger" }} label={`Broken at #${verify.data.brokenAtSeq}: ${verify.data.reason}`} />
            )
          ) : null}
          {verify.isError ? <span className="text-sm text-danger">{toErrorMessage(verify.error)}</span> : null}
        </Card.Content>
      </Card>
      {q.isError ? <FormMessage error={toErrorMessage(q.error)} /> : null}
      <ul className="flex flex-col divide-y divide-separator rounded-xl border border-border text-sm">
        {rows.map((e) => (
          <li key={e.seq} className="flex flex-col gap-1 px-4 py-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="font-medium">{e.action}</span>
              <span className="text-xs text-muted">
                #{e.seq} · {formatDateTime(e.occurredAt)}
              </span>
            </div>
            <span className="text-xs text-muted">
              {e.entityType} {e.entityId.slice(0, 8)} · by {e.actorType}
            </span>
            {e.payload !== "{}" ? <code className="break-all text-xs text-muted">{e.payload}</code> : null}
          </li>
        ))}
      </ul>
      {q.hasNextPage ? (
        <Button size="sm" variant="outline" isPending={q.isFetchingNextPage} onPress={() => void q.fetchNextPage()} className="self-center">
          Load older
        </Button>
      ) : null}
    </div>
  );
}
