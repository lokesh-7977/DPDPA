import { z } from "zod";
import { UuidSchema } from "../../../lib/validation/index.ts";
import { FINDING_STATUSES, SEVERITIES, TASK_PRIORITIES, TASK_STATUSES } from "../utils/rules.ts";

export const TaskListSearch = z.object({
  status: z.enum(TASK_STATUSES).optional().catch(undefined),
  overdue: z.boolean().optional().catch(undefined),
  mine: z.boolean().optional().catch(undefined),
  limit: z.coerce.number().int().min(1).max(500).catch(100).default(100),
});
export type TaskListSearch = z.infer<typeof TaskListSearch>;

const Title = z.string().trim().min(1, "Enter a title").max(300);
const Day = z.iso.date();

export const CreateTaskSchema = z.object({
  title: Title,
  description: z.string().trim().max(5000).nullable().optional(),
  assigneeUserId: UuidSchema.nullable().optional(),
  dueDate: Day.nullable().optional(),
  priority: z.enum(TASK_PRIORITIES).optional(),
  findingIds: z.array(UuidSchema).max(200).optional(),
});
export type CreateTaskInput = z.infer<typeof CreateTaskSchema>;

export const UpdateTaskSchema = z
  .object({
    title: Title,
    description: z.string().trim().max(5000).nullable(),
    assigneeUserId: UuidSchema.nullable(),
    dueDate: Day.nullable(),
    priority: z.enum(TASK_PRIORITIES),
    status: z.enum(TASK_STATUSES),
    statusNote: z.string().trim().max(2000).nullable(),
  })
  .partial();
export type UpdateTaskInput = z.infer<typeof UpdateTaskSchema>;

export const FindingListSearch = z.object({
  assetId: UuidSchema.optional().catch(undefined),
  status: z.enum(FINDING_STATUSES).optional().catch(undefined),
  severity: z.enum(SEVERITIES).optional().catch(undefined),
  before: z.iso.datetime().optional().catch(undefined),
  limit: z.coerce.number().int().min(1).max(500).catch(100).default(100),
});
export type FindingListSearch = z.infer<typeof FindingListSearch>;
