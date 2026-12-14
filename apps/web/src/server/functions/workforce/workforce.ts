import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { ACCESS_DECISIONS } from "../../../features/workforce/utils/workforce.ts";
import { ORG_ROLES, UuidSchema } from "../../../lib/validation/index.ts";
import { unwrap } from "../../integrations/dpdpa-api/client.server.ts";
import { authMiddleware } from "../../middleware/auth.middleware.ts";
import { orNotFound } from "../../utils/not-found.ts";

const Org = z.object({ orgId: UuidSchema });
const Day = z.iso.date();
const Ok = { ok: true as const };

const CourseFields = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().max(2000).nullable(),
  contentUrl: z.url({ protocol: /^https$/ }).max(2000).nullable(),
  body: z.string().max(100_000).nullable(),
  recurrenceDays: z.number().int().min(30).max(730).nullable(),
});

/** Courses + completion report (DPO / admin screen; members use getMyTraining). */
export const getTraining = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator(Org)
  .handler(async ({ data, context }) => {
    const t = context.api.orgs[":orgId"].training;
    const param = { orgId: data.orgId };
    const [courses, report] = await Promise.all([t.courses.$get({ param }).then(unwrap), t.report.$get({ param, query: {} }).then(unwrap)]);
    return { courses, report };
  });

/** The signed-in member's assignments, with the course text / link to complete them. */
export const getMyTraining = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator(Org)
  .handler(async ({ data, context }) => {
    const t = context.api.orgs[":orgId"].training;
    const param = { orgId: data.orgId };
    const [assignments, courses] = await Promise.all([t["my-assignments"].$get({ param }).then(unwrap), t.courses.$get({ param }).then(unwrap)]);
    const byId = new Map(courses.map((c) => [c.id, c]));
    return assignments.map((a) => {
      const c = byId.get(a.courseId);
      return { ...a, contentUrl: c?.contentUrl ?? null, body: c?.body ?? null, description: c?.description ?? null };
    });
  });

export const saveCourse = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(Org.extend({ courseId: UuidSchema.optional(), course: CourseFields, active: z.boolean().optional() }))
  .handler(async ({ data, context }) => {
    const t = context.api.orgs[":orgId"].training.courses;
    const res = data.courseId
      ? await t[":courseId"].$patch({
          param: { orgId: data.orgId, courseId: data.courseId },
          json: { ...data.course, ...(data.active === undefined ? {} : { active: data.active }) },
        })
      : await t.$post({ param: { orgId: data.orgId }, json: data.course });
    await unwrap(res);
    return Ok;
  });

export const assignCourse = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(
    Org.extend({
      courseId: UuidSchema,
      dueDate: Day,
      everyone: z.boolean(),
      roles: z.array(z.enum(ORG_ROLES)).max(5),
      userIds: z.array(UuidSchema).max(500),
    }),
  )
  .handler(async ({ data, context }) => {
    const { orgId, courseId, ...body } = data;
    return unwrap(
      await context.api.orgs[":orgId"].training.courses[":courseId"].assign.$post({
        param: { orgId, courseId },
        json: body.everyone ? { everyone: true, dueDate: body.dueDate } : { roles: body.roles, userIds: body.userIds, dueDate: body.dueDate },
      }),
    );
  });

export const completeAssignment = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(Org.extend({ assignmentId: UuidSchema }))
  .handler(async ({ data, context }) => {
    await unwrap(
      await context.api.orgs[":orgId"].training.assignments[":assignmentId"].complete.$post({
        param: { orgId: data.orgId, assignmentId: data.assignmentId },
      }),
    );
    return Ok;
  });

/* Access reviews */

export const listAccessReviews = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator(Org)
  .handler(async ({ data, context }) => unwrap(await context.api.orgs[":orgId"]["access-reviews"].$get({ param: { orgId: data.orgId } })));

export const getAccessReview = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator(Org.extend({ reviewId: UuidSchema }))
  .handler(async ({ data, context }) =>
    orNotFound(
      context.api.orgs[":orgId"]["access-reviews"][":reviewId"].$get({ param: { orgId: data.orgId, reviewId: data.reviewId } }).then(unwrap),
    ),
  );

export const startAccessReview = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(Org.extend({ dueDate: Day.nullable() }))
  .handler(async ({ data, context }) => {
    const r = await unwrap(
      await context.api.orgs[":orgId"]["access-reviews"].$post({ param: { orgId: data.orgId }, json: data.dueDate ? { dueDate: data.dueDate } : {} }),
    );
    return { id: r.id };
  });

export const decideAccessItem = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(
    Org.extend({
      reviewId: UuidSchema,
      itemId: UuidSchema,
      decision: z.enum(ACCESS_DECISIONS),
      newRole: z.enum(ORG_ROLES).nullable(),
    }),
  )
  .handler(async ({ data, context }) => {
    await unwrap(
      await context.api.orgs[":orgId"]["access-reviews"][":reviewId"].items[":itemId"].$put({
        param: { orgId: data.orgId, reviewId: data.reviewId, itemId: data.itemId },
        json: { decision: data.decision, ...(data.decision === "change_role" ? { newRole: data.newRole } : {}) },
      }),
    );
    return Ok;
  });

export const completeAccessReview = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(Org.extend({ reviewId: UuidSchema }))
  .handler(async ({ data, context }) => {
    await unwrap(
      await context.api.orgs[":orgId"]["access-reviews"][":reviewId"].complete.$post({ param: { orgId: data.orgId, reviewId: data.reviewId } }),
    );
    return Ok;
  });
