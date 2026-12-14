/**
 * Auditor-room response shapes (apps/api http/schemas/auditor-rooms). The API declares its room
 * list routes through one generic helper, so the typed client can't tell them apart; these
 * mirror the allow-listed shapes and are applied in server/functions/auditor only.
 */
export type RoomControlRow = {
  framework: string;
  code: string;
  title: string;
  objective: string | null;
  applicable: boolean;
  status: string;
  automaticCheck: { result: string; reason: string } | null;
  evidence: { current: number; expired: number; pending: number; rejected: number };
  lastReviewedAt: string | null;
  nextReviewAt: string | null;
  reviewOverdue: boolean;
};
export type RoomPolicyRow = {
  policyId: string;
  code: string;
  title: string;
  current: { versionId: string; version: number; approvedAt: string | null } | null;
};
export type RoomRiskRow = {
  id: string;
  ref: string;
  title: string;
  description: string | null;
  category: string;
  inherentScore: number;
  inherentLevel: string;
  residualScore: number;
  residualLevel: string;
  treatment: string;
  status: string;
  acceptedUntil: string | null;
  nextReviewAt: string;
  reviewOverdue: boolean;
};
export type RoomAuditRow = {
  seq: number;
  occurredAt: string;
  actorType: string;
  action: string;
  entityType: string;
  entityId: string | null;
  payload: Record<string, unknown>;
  hash: string;
};
export type RoomTrainingRow = { title: string; completed: number; open: number; overdue: number };
export type RoomAccessReviewRow = { status: string; dueDate: string; startedAt: string; completedAt: string | null };
export type RoomInfo = { name: string; organization: string; scopes: string[]; closesAt: string; auditor: string };
export type RoomEvidenceRow = {
  kind: string;
  title: string;
  description: string | null;
  url: string | null;
  hasFile: boolean;
  collectedAt: string | null;
  validUntil: string;
  status: string;
  decidedAt: string | null;
};
export type RoomControlDetail = { control: RoomControlRow; evidence: RoomEvidenceRow[] };
export type RoomPolicyVersion = { id: string; version: number; status: string; approvedAt: string | null; body: string };
export type RoomRiskDetail = {
  risk: RoomRiskRow;
  controls: { framework: string; controlCode: string; title: string | null; status: string | null }[];
  tasks: { title: string; status: string; priority: string; dueDate: string | null }[];
  history: { kind: string; at: string }[];
};
export type RoomAuditVerify = { valid: boolean; entries: number; brokenAtSeq: number | null };
export type RoomSession = { accessToken: string; expiresAt: string; room: Omit<RoomInfo, "auditor"> };
