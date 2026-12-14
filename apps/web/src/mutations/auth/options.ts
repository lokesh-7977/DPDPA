import { mutationOptions } from "@tanstack/react-query";
import type { LoginInput, RegisterInput } from "../../features/auth/schemas/index.ts";
import type { ChangePasswordInput } from "../../features/settings/schemas/index.ts";
import { authKeys } from "../../queries/auth/keys.ts";
import { changePassword, login, logout, register } from "../../server/functions/auth/index.ts";

/**
 * Sign-in. The previous (anonymous) session entry is dropped so the next guard's
 * ensureQueryData fetches the signed-in user.
 */
export const loginMutationOptions = () =>
  mutationOptions({
    mutationKey: [...authKeys.all, "login"],
    mutationFn: (input: LoginInput) => login({ data: input }),
    onSuccess: (_data, _input, _result, { client }) => {
      client.removeQueries({ queryKey: authKeys.session() });
    },
  });

/** Sign-out: every cached query belonged to that user, so the whole cache goes. */
export const logoutMutationOptions = () =>
  mutationOptions({
    mutationKey: [...authKeys.all, "logout"],
    mutationFn: () => logout(),
    onSettled: (_data, _error, _input, _result, { client }) => {
      client.clear();
    },
  });

/** Accept an invitation (creates the account when new). */
export const registerMutationOptions = () =>
  mutationOptions({
    mutationKey: [...authKeys.all, "register"],
    mutationFn: (input: RegisterInput) => register({ data: input }),
    onSuccess: (_data, _input, _result, { client }) => {
      client.removeQueries({ queryKey: authKeys.session() });
    },
  });

export const changePasswordMutationOptions = () =>
  mutationOptions({
    mutationKey: [...authKeys.all, "change-password"],
    mutationFn: (input: ChangePasswordInput) => changePassword({ data: input }),
  });
