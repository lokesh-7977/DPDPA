/**
 * Response types inferred from apps/api (Hono RPC). Type-only: nothing from the API package is
 * bundled into the browser.
 */
import type { AppType } from "api/client";
import type { hc, InferRequestType, InferResponseType } from "hono/client";

type Client = ReturnType<typeof hc<AppType>>;
type OrgApi = Client["orgs"][":orgId"];

export type Me = InferResponseType<Client["auth"]["me"]["$get"], 200>;
export type OrgMembership = Me["orgs"][number];
export type OrgRole = OrgMembership["role"];

export type Member = InferResponseType<OrgApi["members"]["$get"], 200>[number];
export type CreateInvitationInput = InferRequestType<OrgApi["invitations"]["$post"]>["json"];

/** Dashboard payload as the browser gets it (PII and raw facts stay server-side). */
export type { DashboardOverview, Section } from "../server/functions/dashboard/get-overview.ts";
import type { DashboardOverview } from "../server/functions/dashboard/get-overview.ts";
type Ok<S> = S extends { ok: true; data: infer T } ? T : never;
export type ComplianceScore = Ok<DashboardOverview["score"]>;
export type Readiness = Ok<DashboardOverview["readiness"]>;
export type RightsSummary = Ok<DashboardOverview["rights"]>;
export type BreachSummary = Ok<DashboardOverview["breaches"]>;
export type TaskSummary = Ok<DashboardOverview["tasks"]>;
export type BacklogSummary = Ok<DashboardOverview["backlog"]>;

/** API shapes (server side) — mapped before reaching the browser where noted. */
export type ApiBreach = InferResponseType<OrgApi["breaches"]["$get"], 200>[number];
export type BreachDetail = InferResponseType<OrgApi["breaches"][":breachId"]["$get"], 200>;
export type BreachStatus = ApiBreach["status"];
export type BreachSeverity = ApiBreach["severity"];

export type ApiRightsRequest = InferResponseType<OrgApi["rights-requests"]["$get"], 200>[number];
export type RightsDetail = InferResponseType<OrgApi["rights-requests"][":requestId"]["$get"], 200>;
export type RightsStatus = ApiRightsRequest["status"];
export type RightsType = ApiRightsRequest["type"];

export type ApiControl = InferResponseType<OrgApi["compliance"]["controls"]["$get"], 200>[number];
export type ControlDetail = InferResponseType<
  OrgApi["compliance"]["controls"][":framework"][":code"]["$get"],
  200
>;
export type ControlEvidence = ControlDetail["evidence"][number];
export type ControlStatus = ApiControl["status"];
export type ControlFramework = ApiControl["framework"];

export type ApiTask = InferResponseType<OrgApi["remediation-tasks"]["$get"], 200>[number];
export type ApiFinding = InferResponseType<OrgApi["findings"]["$get"], 200>[number];

export type ApiPurpose = InferResponseType<OrgApi["purposes"]["$get"], 200>[number];
export type ApiConsent = InferResponseType<OrgApi["consents"]["$get"], 200>[number];
export type ApiPrincipal = InferResponseType<OrgApi["data-principals"][":principalId"]["$get"], 200>;
export type RetentionPreviewItem = InferResponseType<OrgApi["retention"]["preview"]["$get"], 200>[number];
export type GuardianVerification = InferResponseType<
  OrgApi["data-principals"][":principalId"]["guardian-verifications"]["$get"],
  200
>[number];

export type InvitationPreview = InferResponseType<Client["invitations"]["preview"]["$post"], 200>;
