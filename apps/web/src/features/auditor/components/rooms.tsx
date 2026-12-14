import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { Link, useRouter } from "@tanstack/react-router";
import { useState } from "react";
import { ConfirmButton, DataTable, FormModal, KeyValue, StatusChip, type Column } from "../../../components/data/index.tsx";
import { CheckGroup, fd, fdAll, Section } from "../../../components/data/fields.tsx";
import { FormMessage } from "../../../components/feedback/index.tsx";
import { Button, Description, Form, Input, Label, TextField } from "../../../components/ui/index.ts";
import { toErrorMessage } from "../../../lib/errors/index.ts";
import { formatDate, formatDateTime, humanize } from "../../../lib/formatters/index.ts";
import { closeRoomMutation, grantMutation, inviteAuditorMutation, openRoomMutation } from "../../../mutations/auditor/index.ts";
import { auditorRoomQueryOptions, auditorRoomsQueryOptions } from "../../../queries/auditor/index.ts";
import type { listAuditorRooms } from "../../../server/functions/auditor/index.ts";
import { useCan } from "../../auth/hooks/use-can.ts";
import { ROOM_SCOPE_LABEL, ROOM_SCOPES, roomExpiryProblem, roomScopesOf, type RoomScope } from "../utils/auditor.ts";

type Room = Awaited<ReturnType<typeof listAuditorRooms>>[number];

export function RoomTable({ orgId }: { orgId: string }) {
  const { data } = useSuspenseQuery(auditorRoomsQueryOptions(orgId));
  const columns: Column<Room>[] = [
    {
      key: "name",
      header: "Room",
      cell: (r) => (
        <Link to="/auditor-rooms/$roomId" params={{ roomId: r.id }} className="font-medium hover:underline">
          {r.name}
        </Link>
      ),
    },
    { key: "scopes", header: "Shared", cell: (r) => roomScopesOf(r.scopes).map((s) => ROOM_SCOPE_LABEL[s]).join(", ") },
    { key: "status", header: "Status", cell: (r) => <StatusChip status={r.open ? "open" : "closed"} tones={{ open: "success", closed: "default" }} /> },
    { key: "closes", header: "Closes", cell: (r) => formatDate(r.revokedAt ?? r.expiresAt) },
  ];
  return <DataTable rows={data} columns={columns} rowKey={(r) => r.id} empty="No auditor rooms yet" caption="Auditor rooms" />;
}

export function OpenRoomButton({ orgId }: { orgId: string }) {
  const router = useRouter();
  const open = useMutation(openRoomMutation(orgId));
  const [problem, setProblem] = useState<string | null>(null);
  if (!useCan("org.manage")) return null;
  return (
    <FormModal title="Open an auditor room" triggerLabel="Open room">
      {(close) => (
        <Form
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            const day = fd(f, "closesOn");
            const expiresAt = day ? new Date(`${day}T23:59:59`).toISOString() : "";
            const scopes = fdAll(f, "scopes").filter((s): s is RoomScope => (ROOM_SCOPES as readonly string[]).includes(s));
            const p =
              (!fd(f, "name") ? "Name the room" : null) ??
              (scopes.length === 0 ? "Share at least one area" : null) ??
              roomExpiryProblem(expiresAt, new Date().toISOString());
            setProblem(p);
            if (p) return;
            open.mutate(
              { name: fd(f, "name"), scopes, expiresAt },
              {
                onSuccess: ({ id }) => {
                  close();
                  void router.navigate({ to: "/auditor-rooms/$roomId", params: { roomId: id } });
                },
              },
            );
          }}
          className="flex flex-col gap-3 pb-2"
        >
          <FormMessage error={problem ?? (open.isError ? toErrorMessage(open.error) : null)} />
          <TextField name="name" isRequired fullWidth>
            <Label>Name</Label>
            <Input maxLength={200} placeholder="FY2026 DPDPA audit" />
          </TextField>
          <CheckGroup name="scopes" legend="What auditors may read" options={ROOM_SCOPES.map((s) => ({ id: s, label: ROOM_SCOPE_LABEL[s] }))} selected={["controls", "policies"]} />
          <TextField name="closesOn" type="date" isRequired fullWidth>
            <Label>Closes on</Label>
            <Input />
            <Description>At most 90 days. Auditors lose access at once when it closes.</Description>
          </TextField>
          <Button type="submit" variant="primary" isPending={open.isPending}>
            Open
          </Button>
        </Form>
      )}
    </FormModal>
  );
}

export function RoomView({ orgId, roomId }: { orgId: string; roomId: string }) {
  const { data } = useSuspenseQuery(auditorRoomQueryOptions(orgId, roomId));
  const isAdmin = useCan("org.manage");
  const r = data.room;
  const close = useMutation(closeRoomMutation(orgId, roomId));
  const grant = useMutation(grantMutation(orgId, roomId));
  const names = new Map(data.grants.map((g) => [g.id, g.name]));

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">{r.name}</h1>
          <StatusChip status={r.open ? "open" : "closed"} tones={{ open: "success", closed: "default" }} />
        </div>
        <KeyValue
          items={[
            ["Shared", roomScopesOf(r.scopes).map((s) => ROOM_SCOPE_LABEL[s]).join(", ")],
            ["Closes", formatDateTime(r.revokedAt ?? r.expiresAt)],
            ["Room ID", <code key="id" className="break-all text-xs">{r.id}</code>],
          ]}
        />
        <p className="text-xs text-muted">Auditors need the room ID to ask for a new sign-in link.</p>
        <FormMessage error={close.isError ? toErrorMessage(close.error) : grant.isError ? toErrorMessage(grant.error) : null} success={grant.isSuccess && grant.variables?.action === "resend" ? "New link sent" : null} />
        {isAdmin && r.open ? <ConfirmButton label="Close room" confirmLabel="Close for everyone now" isPending={close.isPending} onConfirm={() => close.mutate()} /> : null}
      </header>

      <Section title="Auditors" actions={isAdmin && r.open ? <InviteButton orgId={orgId} roomId={roomId} /> : null}>
        {data.grants.length === 0 ? (
          <p className="text-sm text-muted">Nobody invited yet.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-separator text-sm">
            {data.grants.map((g) => (
              <li key={g.id} className="flex flex-wrap items-center justify-between gap-3 py-2">
                <span>
                  <span className="font-medium">{g.name}</span> <span className="text-muted">{g.email}</span>
                  <span className="block text-xs text-muted">
                    {g.revokedAt ? `Removed ${formatDate(g.revokedAt)}` : g.lastSignInAt ? `Last signed in ${formatDateTime(g.lastSignInAt)}` : "Not signed in yet"}
                  </span>
                </span>
                {isAdmin && r.open && !g.revokedAt ? (
                  <span className="flex gap-2">
                    <Button size="sm" variant="outline" isPending={grant.isPending} onPress={() => grant.mutate({ grantId: g.id, action: "resend" })}>
                      Send new link
                    </Button>
                    <ConfirmButton label="Remove" confirmLabel="Remove access" isPending={grant.isPending} onConfirm={() => grant.mutate({ grantId: g.id, action: "revoke" })} />
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title="What they opened">
        {data.access.length === 0 ? (
          <p className="text-sm text-muted">Nothing yet.</p>
        ) : (
          <ul className="flex max-h-96 flex-col gap-1 overflow-auto text-xs">
            {data.access.map((a, i) => (
              <li key={`${a.at}-${i}`}>
                <span className="text-muted">{formatDateTime(a.at)}</span> · {names.get(a.grantId) ?? "Auditor"} · {humanize(a.resource)}
                {a.resourceId ? <code className="text-muted"> {a.resourceId}</code> : null}
              </li>
            ))}
          </ul>
        )}
      </Section>
    </div>
  );
}

function InviteButton({ orgId, roomId }: { orgId: string; roomId: string }) {
  const invite = useMutation(inviteAuditorMutation(orgId, roomId));
  return (
    <FormModal title="Invite an auditor" triggerLabel="Invite">
      {(close) => (
        <Form
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            invite.mutate({ name: fd(f, "name"), email: fd(f, "email") }, { onSuccess: close });
          }}
          className="flex flex-col gap-3 pb-2"
        >
          <FormMessage error={invite.isError ? toErrorMessage(invite.error) : null} />
          <TextField name="name" isRequired fullWidth>
            <Label>Name</Label>
            <Input maxLength={200} />
          </TextField>
          <TextField name="email" type="email" isRequired fullWidth>
            <Label>Email</Label>
            <Input maxLength={254} />
            <Description>Gets a single-use sign-in link (72 hours). Not a member of your organization.</Description>
          </TextField>
          <Button type="submit" variant="primary" isPending={invite.isPending}>
            Invite
          </Button>
        </Form>
      )}
    </FormModal>
  );
}
