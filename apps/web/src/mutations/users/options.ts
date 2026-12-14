import { mutationOptions } from "@tanstack/react-query";
import type {
  ChangeRoleInput,
  InviteMemberInput,
  MemberRef,
} from "../../features/users/schemas/index.ts";
import { usersKeys } from "../../queries/users/keys.ts";
import { usersQueryOptions } from "../../queries/users/options.ts";
import { createUser, deleteUser, updateUser } from "../../server/functions/users/index.ts";
import { withoutMember, withRole } from "./helpers.ts";

/** Invite someone. The member list only changes once they accept, so nothing is invalidated. */
export const createUserMutationOptions = () =>
  mutationOptions({
    mutationKey: [...usersKeys.all, "create"],
    mutationFn: (input: InviteMemberInput) => createUser({ data: input }),
  });

/**
 * Role change, applied optimistically: the list updates on click and rolls back if the API
 * refuses (e.g. 409 for the last org_admin). The server's answer is re-read afterwards.
 */
export const updateUserMutationOptions = () =>
  mutationOptions({
    mutationKey: [...usersKeys.all, "update"],
    mutationFn: (input: ChangeRoleInput) => updateUser({ data: input }),
    onMutate: async (input, { client }) => {
      const { queryKey } = usersQueryOptions(input.orgId);
      await client.cancelQueries({ queryKey });
      const previous = client.getQueryData(queryKey);
      client.setQueryData(queryKey, (old) => withRole(old, input.userId, input.role));
      return { previous };
    },
    onError: (_error, input, result, { client }) => {
      if (result?.previous) {
        client.setQueryData(usersQueryOptions(input.orgId).queryKey, result.previous);
      }
    },
    onSettled: (_data, _error, input, _result, { client }) =>
      client.invalidateQueries({ queryKey: usersKeys.org(input.orgId) }),
  });

/** Remove a member, optimistically. */
export const deleteUserMutationOptions = () =>
  mutationOptions({
    mutationKey: [...usersKeys.all, "delete"],
    mutationFn: (input: MemberRef) => deleteUser({ data: input }),
    onMutate: async (input, { client }) => {
      const { queryKey } = usersQueryOptions(input.orgId);
      await client.cancelQueries({ queryKey });
      const previous = client.getQueryData(queryKey);
      client.setQueryData(queryKey, (old) => withoutMember(old, input.userId));
      return { previous };
    },
    onError: (_error, input, result, { client }) => {
      if (result?.previous) {
        client.setQueryData(usersQueryOptions(input.orgId).queryKey, result.previous);
      }
    },
    onSettled: (_data, _error, input, _result, { client }) =>
      client.invalidateQueries({ queryKey: usersKeys.org(input.orgId) }),
  });
