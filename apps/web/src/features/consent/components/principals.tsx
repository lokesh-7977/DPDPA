import { useMutation, useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { useState } from "react";
import { ConfirmButton, FormModal, KeyValue, StatusChip } from "../../../components/data/index.tsx";
import { FormMessage } from "../../../components/feedback/index.tsx";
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
import { formatDate, formatDateTime, humanize } from "../../../lib/formatters/index.ts";
import { fieldErrors, UuidSchema } from "../../../lib/validation/index.ts";
import {
  activityMutation,
  createPrincipalMutation,
  erasePrincipalMutation,
  holdMutation,
  recordVerificationMutation,
  revokeVerificationMutation,
} from "../../../mutations/consent/index.ts";
import { principalQueryOptions, verificationsQueryOptions } from "../../../queries/consent/index.ts";
import { useCan } from "../../auth/hooks/use-can.ts";
import {
  APPOINTING_AUTHORITIES,
  CreatePrincipalSchema,
  HoldSchema,
  VERIFICATION_METHODS,
  VerificationSchema,
} from "../schemas/index.ts";

/** Open a principal by id (there is no searchable directory: ids come from your systems). */
export function PrincipalLookup() {
  const router = useRouter();
  const [error, setError] = useState<Record<string, string>>({});
  return (
    <Form
      validationBehavior="aria"
      validationErrors={error}
      onSubmit={(e) => {
        e.preventDefault();
        const id = String(new FormData(e.currentTarget).get("id") ?? "").trim();
        if (!UuidSchema.safeParse(id).success) return setError({ id: "Enter a Data Principal id" });
        setError({});
        void router.navigate({ to: "/principals/$principalId", params: { principalId: id } });
      }}
      className="flex max-w-xl items-end gap-2"
    >
      <TextField name="id" fullWidth>
        <Label>Data Principal id</Label>
        <Input className="font-mono text-xs" />
        <FieldError />
      </TextField>
      <Button type="submit" variant="outline">
        Open
      </Button>
    </Form>
  );
}

export function CreatePrincipalButton({ orgId }: { orgId: string }) {
  const router = useRouter();
  const create = useMutation(createPrincipalMutation(orgId));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isChild, setIsChild] = useState(false);
  if (!useCan("data.write")) return null;
  return (
    <FormModal title="Add Data Principal" triggerLabel="Add principal">
      {(close) => (
        <Form
          validationBehavior="aria"
          validationErrors={errors}
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            const opt = (k: string) => String(f.get(k) ?? "").trim() || undefined;
            const parsed = CreatePrincipalSchema.safeParse({
              externalRef: f.get("externalRef"),
              email: opt("email"),
              phone: opt("phone"),
              isChild,
              ...(isChild ? { guardianId: opt("guardianId"), guardianKind: "parent" } : {}),
            });
            if (!parsed.success) return setErrors(fieldErrors(parsed.error));
            setErrors({});
            create.mutate(parsed.data, {
              onSuccess: ({ id }) => {
                close();
                void router.navigate({ to: "/principals/$principalId", params: { principalId: id } });
              },
            });
          }}
          className="flex flex-col gap-3 pb-2"
        >
          <FormMessage error={create.isError ? toErrorMessage(create.error) : null} />
          <TextField name="externalRef" isRequired fullWidth>
            <Label>Your reference</Label>
            <Input maxLength={200} placeholder="user_123" />
            <Description>Your system&apos;s id for this person.</Description>
            <FieldError />
          </TextField>
          <div className="grid gap-3 sm:grid-cols-2">
            <TextField name="email" type="email" fullWidth>
              <Label>Email</Label>
              <Input />
              <FieldError />
            </TextField>
            <TextField name="phone" type="tel" fullWidth>
              <Label>Phone</Label>
              <Input />
              <FieldError />
            </TextField>
          </div>
          <Checkbox isSelected={isChild} onChange={setIsChild}>
            <Checkbox.Control>
              <Checkbox.Indicator />
            </Checkbox.Control>
            <Checkbox.Content>
              <Label>Child (under 18): consent comes from a verified parent (s.9)</Label>
            </Checkbox.Content>
          </Checkbox>
          {isChild ? (
            <TextField name="guardianId" isRequired fullWidth>
              <Label>Parent&apos;s Data Principal id</Label>
              <Input className="font-mono text-xs" />
              <FieldError />
            </TextField>
          ) : null}
          <Button type="submit" variant="primary" isPending={create.isPending}>
            Add
          </Button>
        </Form>
      )}
    </FormModal>
  );
}

export function PrincipalView({ orgId, principalId }: { orgId: string; principalId: string }) {
  const { data: p } = useSuspenseQuery(principalQueryOptions(orgId, principalId));
  const canWrite = useCan("data.write");
  const canApprove = useCan("data.approve");
  const erase = useMutation(erasePrincipalMutation(orgId, principalId));
  const activity = useMutation(activityMutation(orgId, principalId));
  const erased = p.erasedAt !== null;

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-2">
        <p className="font-mono text-xs text-muted">{p.id}</p>
        <h1 className="text-2xl font-semibold tracking-tight">{p.externalRef}</h1>
        <div className="flex flex-wrap gap-2">
          {erased ? <StatusChip status="erased" tones={{ erased: "default" }} label={`Erased ${formatDate(p.erasedAt ?? "")}`} /> : null}
          {p.isChild ? <StatusChip status="child" tones={{ child: "warning" }} label="Child" /> : null}
          {p.erasureScheduledFor ? (
            <StatusChip status="scheduled" tones={{ scheduled: "danger" }} label={`Erasure scheduled ${formatDateTime(p.erasureScheduledFor)}`} />
          ) : null}
          {p.holdUntil ? <StatusChip status="hold" tones={{ hold: "accent" }} label={`Legal hold until ${formatDate(p.holdUntil)}`} /> : null}
        </div>
        <FormMessage
          error={erase.isError ? toErrorMessage(erase.error) : activity.isError ? toErrorMessage(activity.error) : null}
          success={erase.data ? `Erased. ${erase.data.consentsWithdrawn} consents withdrawn.` : activity.isSuccess ? "Activity recorded" : null}
        />
        {!erased ? (
          <div className="flex flex-wrap gap-2">
            {canWrite ? (
              <Button size="sm" variant="outline" isPending={activity.isPending} onPress={() => activity.mutate()}>
                Record activity
              </Button>
            ) : null}
            {canApprove ? (
              <ConfirmButton label="Erase (s.12)" confirmLabel="Erase permanently" isPending={erase.isPending} onConfirm={() => erase.mutate()} />
            ) : null}
          </div>
        ) : null}
      </header>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <Card.Header>
            <Card.Title>Details</Card.Title>
            <Card.Description>Personal data: use only for this person&apos;s requests.</Card.Description>
          </Card.Header>
          <Card.Content>
            <KeyValue
              items={[
                ["Email", p.email],
                ["Phone", p.phone],
                ["Last active", formatDateTime(p.lastActiveAt)],
                ["Guardian", p.guardianId ? `${humanize(p.guardianKind ?? "")} · ${p.guardianId.slice(0, 8)}…` : null],
                ["Erasure reason", p.erasureReason],
                ["Added", formatDate(p.createdAt)],
              ]}
            />
          </Card.Content>
        </Card>
        {!erased && canApprove ? <HoldCard orgId={orgId} principalId={principalId} onHold={p.holdUntil !== null} /> : null}
        {p.guardianId ? <VerificationsCard orgId={orgId} principalId={principalId} kind={p.guardianKind} erased={erased} /> : null}
      </div>
    </div>
  );
}

function HoldCard({ orgId, principalId, onHold }: { orgId: string; principalId: string; onHold: boolean }) {
  const hold = useMutation(holdMutation(orgId, principalId));
  const [errors, setErrors] = useState<Record<string, string>>({});
  return (
    <Card>
      <Card.Header>
        <Card.Title>Legal hold (s.8(7))</Card.Title>
        <Card.Description>Retention erasure skips this person while a law requires keeping the data.</Card.Description>
      </Card.Header>
      <Card.Content>
        <FormMessage error={hold.isError ? toErrorMessage(hold.error) : null} />
        {onHold ? (
          <Button size="sm" variant="outline" isPending={hold.isPending} onPress={() => hold.mutate(null)}>
            Release hold
          </Button>
        ) : (
          <Form
            validationBehavior="aria"
            validationErrors={errors}
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              const parsed = HoldSchema.safeParse({ holdUntil: f.get("holdUntil"), reason: f.get("reason") });
              if (!parsed.success) return setErrors(fieldErrors(parsed.error));
              setErrors({});
              hold.mutate(parsed.data);
            }}
            className="flex flex-col gap-3"
          >
            <TextField name="holdUntil" type="date" isRequired fullWidth>
              <Label>Keep until</Label>
              <Input />
              <FieldError />
            </TextField>
            <TextField name="reason" isRequired fullWidth>
              <Label>Law that requires it</Label>
              <TextArea rows={2} maxLength={1000} />
              <FieldError />
            </TextField>
            <Button type="submit" size="sm" variant="outline" isPending={hold.isPending} className="self-start">
              Place hold
            </Button>
          </Form>
        )}
      </Card.Content>
    </Card>
  );
}

function VerificationsCard({
  orgId,
  principalId,
  kind,
  erased,
}: {
  orgId: string;
  principalId: string;
  kind: "parent" | "lawful_guardian" | null;
  erased: boolean;
}) {
  const list = useQuery(verificationsQueryOptions(orgId, principalId));
  const canApprove = useCan("data.approve");
  const record = useMutation(recordVerificationMutation(orgId, principalId));
  const revoke = useMutation(revokeVerificationMutation(orgId));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [method, setMethod] = useState<(typeof VERIFICATION_METHODS)[number]>(
    kind === "lawful_guardian" ? "appointment_verified" : "reliable_details_held",
  );
  const active = list.data?.filter((v) => v.revokedAt === null) ?? [];

  return (
    <Card>
      <Card.Header>
        <Card.Title>Guardian verification</Card.Title>
        <Card.Description>Consent for this person needs an active verification (r.10 / r.11).</Card.Description>
      </Card.Header>
      <Card.Content className="flex flex-col gap-3">
        <FormMessage error={record.isError ? toErrorMessage(record.error) : revoke.isError ? toErrorMessage(revoke.error) : null} />
        {active.length ? (
          <ul className="flex flex-col divide-y divide-separator text-sm">
            {active.map((v) => (
              <li key={v.id} className="flex items-center justify-between gap-3 py-2">
                <span>
                  {humanize(v.method)}
                  <span className="block text-xs text-muted">{formatDateTime(v.verifiedAt)}{v.reference ? ` · ${v.reference}` : ""}</span>
                </span>
                {canApprove ? (
                  <ConfirmButton label="Revoke" confirmLabel="Revoke verification" isPending={revoke.isPending} onConfirm={() => revoke.mutate(v.id)} />
                ) : null}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-warning">No active verification: consents will be refused.</p>
        )}
        {canApprove && !erased ? (
          <Form
            validationBehavior="aria"
            validationErrors={errors}
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              const opt = (k: string) => String(f.get(k) ?? "").trim() || null;
              const parsed = VerificationSchema.safeParse({
                method,
                tokenIssuer: opt("tokenIssuer"),
                appointingAuthority: method === "appointment_verified" ? f.get("appointingAuthority") : null,
                reference: opt("reference"),
              });
              if (!parsed.success) return setErrors(fieldErrors(parsed.error));
              setErrors({});
              record.mutate(parsed.data);
            }}
            className="flex flex-col gap-3"
          >
            <Select selectedKey={method} onSelectionChange={(k) => {
              const m = VERIFICATION_METHODS.find((x) => x === k);
              if (m) setMethod(m);
            }}>
              <Label>Method</Label>
              <Select.Trigger>
                <Select.Value />
                <Select.Indicator />
              </Select.Trigger>
              <Select.Popover>
                <ListBox>
                  {VERIFICATION_METHODS.map((m) => (
                    <ListBox.Item key={m} id={m} textValue={humanize(m)}>
                      {humanize(m)}
                      <ListBox.ItemIndicator />
                    </ListBox.Item>
                  ))}
                </ListBox>
              </Select.Popover>
            </Select>
            {method === "virtual_token" ? (
              <TextField name="tokenIssuer" fullWidth>
                <Label>Token issuer</Label>
                <Input maxLength={200} placeholder="e.g. DigiLocker" />
              </TextField>
            ) : null}
            {method === "appointment_verified" ? (
              <Select name="appointingAuthority" defaultSelectedKey="court">
                <Label>Appointed by</Label>
                <Select.Trigger>
                  <Select.Value />
                  <Select.Indicator />
                </Select.Trigger>
                <Select.Popover>
                  <ListBox>
                    {APPOINTING_AUTHORITIES.map((a) => (
                      <ListBox.Item key={a} id={a} textValue={humanize(a)}>
                        {humanize(a)}
                        <ListBox.ItemIndicator />
                      </ListBox.Item>
                    ))}
                  </ListBox>
                </Select.Popover>
              </Select>
            ) : null}
            <TextField name="reference" fullWidth>
              <Label>Reference</Label>
              <Input maxLength={200} />
              <Description>Token or document reference. Never an Aadhaar number.</Description>
              <FieldError />
            </TextField>
            <Button type="submit" size="sm" variant="outline" isPending={record.isPending} className="self-start">
              Record verification
            </Button>
          </Form>
        ) : null}
      </Card.Content>
    </Card>
  );
}
