import { createServerFn } from "@tanstack/react-start";
import { OrgScopeSchema } from "../../../features/users/schemas/index.ts";
import { ApiError, unwrap, type Api } from "../../integrations/dpdpa-api/client.server.ts";
import { authMiddleware } from "../../middleware/auth.middleware.ts";

/** Rows fetched per list; counts at this size are shown as "N+". */
const LIST_LIMIT = 500;
/** Rows of each list sent to the browser. */
const TOP = 6;

export type Section<T> =
  | { ok: true; data: T }
  /** forbidden = the member's role may not read this area; error = API failure. */
  | { ok: false; reason: "forbidden" | "error" };

const byDue = (a: string | null, b: string | null) =>
  (a ?? "9999").localeCompare(b ?? "9999");

async function section<T>(work: Promise<T>): Promise<Section<T>> {
  try {
    return { ok: true, data: await work };
  } catch (err) {
    // A revoked session must still reach authMiddleware (sign-out + redirect).
    if (err instanceof ApiError && err.status === 401) throw err;
    if (err instanceof ApiError && (err.status === 403 || err.status === 404)) {
      return { ok: false, reason: "forbidden" };
    }
    return { ok: false, reason: "error" };
  }
}

async function score(api: Api, orgId: string) {
  const s = await unwrap(
    await api.orgs[":orgId"]["compliance-score"].$get({ param: { orgId } }),
  );
  // `signals` (raw facts) stay on the server.
  return { score: s.score, grade: s.grade, components: s.components, drivers: s.drivers };
}

async function readiness(api: Api, orgId: string) {
  const rows = await unwrap(await api.orgs[":orgId"].compliance.summary.$get({ param: { orgId } }));
  return rows.map((r) => ({
    framework: r.framework,
    percent: r.percent,
    applicable: r.applicable,
    met: r.counts.met ?? 0,
    stale: r.counts.stale ?? 0,
  }));
}

/** Open rights requests (clock running). Requester name / email / details never leave the server. */
async function rights(api: Api, orgId: string) {
  const list = (status: "open" | "in_progress") =>
    api.orgs[":orgId"]["rights-requests"]
      .$get({ param: { orgId }, query: { status, limit: String(LIST_LIMIT) } })
      .then(unwrap);
  const rows = (await Promise.all([list("open"), list("in_progress")])).flat();
  rows.sort((a, b) => byDue(a.dueAt, b.dueAt));
  return {
    open: rows.length,
    overdue: rows.filter((r) => r.overdue).length,
    capped: rows.length >= LIST_LIMIT,
    items: rows.slice(0, TOP).map((r) => ({
      id: r.id,
      reference: r.reference,
      type: r.type,
      status: r.status,
      dueAt: r.dueAt,
      overdue: r.overdue,
    })),
  };
}

/** Breaches not closed / dismissed, with the Board report clock (r.7). */
async function breaches(api: Api, orgId: string) {
  const list = (status: "reported" | "investigating" | "contained") =>
    api.orgs[":orgId"].breaches
      .$get({ param: { orgId }, query: { status, limit: String(LIST_LIMIT) } })
      .then(unwrap);
  const rows = (
    await Promise.all([list("reported"), list("investigating"), list("contained")])
  ).flat();
  rows.sort((a, b) => byDue(a.boardReportDueAt, b.boardReportDueAt));
  return {
    open: rows.length,
    reportOverdue: rows.filter((b) => b.boardReportOverdue).length,
    items: rows.slice(0, TOP).map((b) => ({
      id: b.id,
      reference: b.reference,
      title: b.title,
      severity: b.severity,
      status: b.status,
      boardReportDueAt: b.boardExtendedUntil ?? b.boardReportDueAt,
      boardReportSent: b.boardReportSentAt !== null,
      boardReportOverdue: b.boardReportOverdue,
    })),
  };
}

async function overdueTasks(api: Api, orgId: string) {
  const rows = await unwrap(
    await api.orgs[":orgId"]["remediation-tasks"].$get({
      param: { orgId },
      query: { overdue: "true", limit: String(LIST_LIMIT) },
    }),
  );
  rows.sort((a, b) => byDue(a.dueDate, b.dueDate));
  return {
    overdue: rows.length,
    capped: rows.length >= LIST_LIMIT,
    items: rows.slice(0, TOP).map((t) => ({
      id: t.id,
      title: t.title,
      priority: t.priority,
      dueDate: t.dueDate,
    })),
  };
}

async function backlog(api: Api, orgId: string) {
  const rows = await unwrap(await api.orgs[":orgId"].program.backlog.$get({ param: { orgId } }));
  return {
    total: rows.length,
    items: rows.slice(0, TOP).map((c) => ({
      framework: c.framework,
      code: c.code,
      title: c.title,
      status: c.status,
      pendingEvidence: c.pendingEvidence,
    })),
  };
}

/**
 * Everything the dashboard shows, in one browser round trip. The API calls run in parallel on
 * the server; each section succeeds or fails on its own (a viewer without access to breaches
 * still sees the rest). The API checks membership and role on every call.
 */
export const getDashboardOverview = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator(OrgScopeSchema)
  .handler(async ({ data, context }) => {
    const { api } = context;
    const { orgId } = data;
    const [s, r, rr, b, t, bl] = await Promise.all([
      section(score(api, orgId)),
      section(readiness(api, orgId)),
      section(rights(api, orgId)),
      section(breaches(api, orgId)),
      section(overdueTasks(api, orgId)),
      section(backlog(api, orgId)),
    ]);
    return {
      score: s,
      readiness: r,
      rights: rr,
      breaches: b,
      tasks: t,
      backlog: bl,
      generatedAt: new Date().toISOString(),
    };
  });

export type DashboardOverview = Awaited<ReturnType<typeof getDashboardOverview>>;
