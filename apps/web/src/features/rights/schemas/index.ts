import { z } from "zod";
import { EmailSchema, UuidSchema } from "../../../lib/validation/index.ts";

export const RIGHTS_TYPES = ["access", "correction", "erasure", "nomination", "grievance"] as const;
export const RIGHTS_STATUSES = ["pending_verification", "open", "in_progress", "completed", "rejected"] as const;

export const RightsListSearch = z.object({
  status: z.enum(RIGHTS_STATUSES).optional().catch(undefined),
  type: z.enum(RIGHTS_TYPES).optional().catch(undefined),
  overdue: z.boolean().optional().catch(undefined),
  mine: z.boolean().optional().catch(undefined),
  limit: z.coerce.number().int().min(1).max(500).catch(100).default(100),
});
export type RightsListSearch = z.infer<typeof RightsListSearch>;

export const RightsRef = z.object({ orgId: UuidSchema, requestId: UuidSchema });

const Text = (max: number) => z.string().trim().max(max);

/** Requester-facing submission (public form and staff intake share it). */
export const RightsSubmissionSchema = z.object({
  type: z.enum(RIGHTS_TYPES),
  requesterEmail: EmailSchema,
  requesterName: Text(200).nullable().optional(),
  identifier: Text(200).nullable().optional(),
  details: Text(5000).nullable().optional(),
});
export type RightsSubmissionInput = z.infer<typeof RightsSubmissionSchema>;

export const StaffSubmissionSchema = RightsSubmissionSchema.extend({
  verificationNote: Text(1000).min(1, "Say how identity was checked"),
});
export type StaffSubmissionInput = z.infer<typeof StaffSubmissionSchema>;

export const RightsMoveSchema = RightsRef.extend({
  action: z.enum(["start", "complete", "reject"]),
  text: Text(10000).optional(),
});

const Phone = z
  .string()
  .trim()
  .regex(/^\+?[0-9 ()-]{6,20}$/, "Enter a phone number");

/** s.12(2) correction of contact details; empty = unchanged, "clear" handled by the form. */
export const CorrectionSchema = z
  .object({ email: EmailSchema.nullable(), phone: Phone.nullable() })
  .partial()
  .refine((v) => Object.keys(v).length > 0, "Nothing to correct");

export const NominationSchema = z.object({
  nomineeName: Text(200).min(1, "Enter the nominee's name"),
  nomineeEmail: EmailSchema.nullable().optional(),
  nomineePhone: Phone.nullable().optional(),
  relationship: Text(100).nullable().optional(),
});

/** Empty strings from a form → absent. */
export const blankToUndefined = <T extends Record<string, unknown>>(o: T): Partial<T> =>
  Object.fromEntries(
    Object.entries(o).filter(([, v]) => !(typeof v === "string" && v.trim() === "") && v != null),
  ) as Partial<T>;
