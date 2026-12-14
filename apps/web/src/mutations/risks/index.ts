import { mutationOptions, type QueryClient } from "@tanstack/react-query";
import { controlsKeys } from "../../queries/controls/index.ts";
import { dashboardKeys } from "../../queries/dashboard/keys.ts";
import { remediationKeys } from "../../queries/remediation/index.ts";
import { dpiaKeys, risksKeys } from "../../queries/risks/index.ts";
import {
  acceptRisk,
  addRiskTask,
  createDpia,
  createRisk,
  deleteDpiaRisk,
  moveDpia,
  moveRisk,
  saveDpiaRisk,
  setRiskControls,
  updateDpia,
  updateRisk,
} from "../../server/functions/risks/index.ts";

type DataOf<F extends (arg: { data: never }) => unknown> = Parameters<F>[0]["data"];

/** Risks feed the score (untreated high / critical) and the dashboard. */
const refreshRisks = (client: QueryClient, orgId: string) =>
  Promise.all([
    client.invalidateQueries({ queryKey: risksKeys.all(orgId) }),
    client.invalidateQueries({ queryKey: dashboardKeys.all }),
  ]);

export const createRiskMutation = (orgId: string) =>
  mutationOptions({
    mutationFn: (risk: DataOf<typeof createRisk>["risk"]) => createRisk({ data: { orgId, risk } }),
    onSuccess: (_d, _v, _r, { client }) => refreshRisks(client, orgId),
  });

export const updateRiskMutation = (orgId: string, riskId: string) =>
  mutationOptions({
    mutationFn: (patch: DataOf<typeof updateRisk>["patch"]) => updateRisk({ data: { orgId, riskId, patch } }),
    onSuccess: (_d, _v, _r, { client }) => refreshRisks(client, orgId),
  });

export const setRiskControlsMutation = (orgId: string, riskId: string) =>
  mutationOptions({
    mutationFn: (controls: DataOf<typeof setRiskControls>["controls"]) => setRiskControls({ data: { orgId, riskId, controls } }),
    onSuccess: (_d, _v, _r, { client }) => refreshRisks(client, orgId),
  });

export const acceptRiskMutation = (orgId: string, riskId: string) =>
  mutationOptions({
    mutationFn: (input: { justification: string; acceptedUntil: string }) => acceptRisk({ data: { orgId, riskId, ...input } }),
    onSuccess: (_d, _v, _r, { client }) => refreshRisks(client, orgId),
  });

export const moveRiskMutation = (orgId: string, riskId: string) =>
  mutationOptions({
    mutationFn: (action: "review" | "close" | "reopen") => moveRisk({ data: { orgId, riskId, action } }),
    onSuccess: (_d, _v, _r, { client }) => refreshRisks(client, orgId),
  });

export const addRiskTaskMutation = (orgId: string, riskId: string) =>
  mutationOptions({
    mutationFn: (input: Omit<DataOf<typeof addRiskTask>, "orgId" | "riskId">) => addRiskTask({ data: { orgId, riskId, ...input } }),
    onSuccess: (_d, _v, _r, { client }) =>
      Promise.all([refreshRisks(client, orgId), client.invalidateQueries({ queryKey: remediationKeys.all(orgId) })]),
  });

/* DPIA: approval feeds control checks (DPIA facts). */
const refreshDpia = (client: QueryClient, orgId: string) =>
  Promise.all([
    client.invalidateQueries({ queryKey: dpiaKeys.all(orgId) }),
    client.invalidateQueries({ queryKey: controlsKeys.all(orgId) }),
  ]);

export const createDpiaMutation = (orgId: string) =>
  mutationOptions({
    mutationFn: (input: { title: string; isSdfAnnual: boolean }) => createDpia({ data: { orgId, ...input } }),
    onSuccess: (_d, _v, _r, { client }) => refreshDpia(client, orgId),
  });

export const updateDpiaMutation = (orgId: string, dpiaId: string) =>
  mutationOptions({
    mutationFn: (patch: DataOf<typeof updateDpia>["patch"]) => updateDpia({ data: { orgId, dpiaId, patch } }),
    onSuccess: (_d, _v, _r, { client }) => refreshDpia(client, orgId),
  });

export const moveDpiaMutation = (orgId: string, dpiaId: string) =>
  mutationOptions({
    mutationFn: (input: { action: "submit" | "approve" | "reject" | "suggest"; note?: string }) =>
      moveDpia({ data: { orgId, dpiaId, ...input } }),
    onSuccess: (_d, _v, _r, { client }) => refreshDpia(client, orgId),
  });

export const saveDpiaRiskMutation = (orgId: string, dpiaId: string) =>
  mutationOptions({
    mutationFn: (input: { riskId?: string; risk: DataOf<typeof saveDpiaRisk>["risk"] }) => saveDpiaRisk({ data: { orgId, dpiaId, ...input } }),
    onSuccess: (_d, _v, _r, { client }) => refreshDpia(client, orgId),
  });

export const deleteDpiaRiskMutation = (orgId: string, dpiaId: string) =>
  mutationOptions({
    mutationFn: (riskId: string) => deleteDpiaRisk({ data: { orgId, dpiaId, riskId } }),
    onSuccess: (_d, _v, _r, { client }) => refreshDpia(client, orgId),
  });
