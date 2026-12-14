import { z } from "zod";
import { EmailSchema, NewPasswordSchema, PASSWORD_MAX } from "../../../lib/validation/index.ts";

export const LoginSchema = z.object({
  email: EmailSchema,
  // Max only: a short wrong password gets the same answer as any other wrong one.
  password: z.string().min(1, "Enter your password").max(PASSWORD_MAX),
});
export type LoginInput = z.infer<typeof LoginSchema>;

/** Accepting an invitation; name + password only when no account exists yet. */
export const RegisterSchema = z.object({
  token: z.string().min(20).max(200),
  name: z.string().trim().min(1, "Enter your name").max(200).optional(),
  password: NewPasswordSchema.optional(),
});
export type RegisterInput = z.infer<typeof RegisterSchema>;

export const InvitationTokenSchema = z.object({ token: z.string().min(20).max(200) });
