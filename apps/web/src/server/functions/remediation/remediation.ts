import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
  CreateTaskSchema,
  FindingListSearch,
  TaskListSearch,
  UpdateTaskSchema,
} from "../../../features/remediation/schemas/index.ts";
import { FINDING_STATUSES } from "../../../features/remediation/utils/rules.ts";
import { UuidSchema } from "../../../lib/validation/index.ts";
import { unwrap } from "../../integrations/dpdpa-api/client.server.ts";
import { authMiddleware } from "../../middleware/auth.middleware.ts";
import { orNotFound } from "../../utils/not-found.ts";

const Org = z.object({ orgId: UuidSchema });

export const listTasks = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator(TaskListSearch.extend({ orgId: UuidSchema }))
  .handler(async ({ data, context }) => {
    const me = data.mine ? (await unwrap(await context.api.auth.me.$get())).id : undefined;
    const rows = await unwrap(
      await context.api.orgs[":orgId"]["remediation-tasks"].$get({
        param: { orgId: data.orgId },
        query: {
          limit: String(data.limit),
          ...(data.status ? { status: data.status } : {}),
          ...(data.overdue !== undefined ? { overdue: String(data.overdue) } : {}),
          ...(me ? { assigneeUserId: me } : {}),
        },
      }),
    );
    return { rows, hasMore: rows.length >= data.limit };
  });

export const getTask = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator(Org.extend({ taskId: UuidSchema }))
  .handler(async ({ data, context }) =>
    orNotFound(
      context.api.orgs[":orgId"]["remediation-tasks"][":taskId"]
        .$get({ param: { orgId: data.orgId, taskId: data.taskId } })
        .then(unwrap),
    ),
  );

export const createTask = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(CreateTaskSchema.extend({ orgId: UuidSchema }))
  .handler(async ({ data, context }) => {
    const { orgId, ...body } = data;
    const t = await unwrap(
      await context.api.orgs[":orgId"]["remediation-tasks"].$post({ param: { orgId }, json: body }),
    );
    return { id: t.id };
  });

export const updateTask = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(Org.extend({ taskId: UuidSchema, patch: UpdateTaskSchema }))
  .handler(async ({ data, context }) => {
    await unwrap(
      await context.api.orgs[":orgId"]["remediation-tasks"][":taskId"].$patch({
        param: { orgId: data.orgId, taskId: data.taskId },
        json: data.patch,
      }),
    );
    return { ok: true as const };
  });

/** Code findings (cursor paging by createdAt) + repo names for display. */
export const listFindings = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator(FindingListSearch.extend({ orgId: UuidSchema }))
  .handler(async ({ data, context }) => {
    const org = context.api.orgs[":orgId"];
    const { orgId, ...q } = data;
    const [rows, assets] = await Promise.all([
      org.findings
        .$get({
          param: { orgId },
          query: {
            limit: String(q.limit),
            ...(q.assetId ? { assetId: q.assetId } : {}),
            ...(q.status ? { status: q.status } : {}),
            ...(q.severity ? { severity: q.severity } : {}),
            ...(q.before ? { before: q.before } : {}),
          },
        })
        .then(unwrap),
      org.assets.$get({ param: { orgId } }).then(unwrap),
    ]);
    return {
      rows,
      assets: assets.map((a) => ({ id: a.id, name: a.name })),
      nextBefore: rows.length >= q.limit ? (rows.at(-1)?.createdAt ?? null) : null,
    };
  });

export const setFindingStatus = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(
    Org.extend({
      findingId: UuidSchema,
      status: z.enum(FINDING_STATUSES),
      note: z.string().trim().max(1000).optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    await unwrap(
      await context.api.orgs[":orgId"].findings[":findingId"].$patch({
        param: { orgId: data.orgId, findingId: data.findingId },
        json: { status: data.status, ...(data.note ? { note: data.note } : {}) },
      }),
    );
    return { ok: true as const };
  });
