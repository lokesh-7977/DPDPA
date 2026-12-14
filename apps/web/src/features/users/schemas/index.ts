import { z } from "zod";
import { EmailSchema, OrgRoleSchema, UuidSchema } from "../../../lib/validation/index.ts";

export const OrgScopeSchema = z.object({ orgId: UuidSchema });

export const InviteMemberSchema = z.object({
  orgId: UuidSchema,
  email: EmailSchema,
  role: OrgRoleSchema,
});
export type InviteMemberInput = z.infer<typeof InviteMemberSchema>;

export const ChangeRoleSchema = z.object({
  orgId: UuidSchema,
  userId: UuidSchema,
  role: OrgRoleSchema,
});
export type ChangeRoleInput = z.infer<typeof ChangeRoleSchema>;

export const MemberRefSchema = z.object({ orgId: UuidSchema, userId: UuidSchema });
export type MemberRef = z.infer<typeof MemberRefSchema>;
