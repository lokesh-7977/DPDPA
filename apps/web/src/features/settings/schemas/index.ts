import { z } from "zod";
import { NewPasswordSchema, PASSWORD_MAX, UuidSchema } from "../../../lib/validation/index.ts";

export const ChangePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password").max(PASSWORD_MAX),
    newPassword: NewPasswordSchema,
    confirmPassword: z.string(),
  })
  .refine((v) => v.newPassword === v.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match",
  });
export type ChangePasswordInput = z.infer<typeof ChangePasswordSchema>;

export const SelectOrgSchema = z.object({ orgId: UuidSchema });
