import { mutationOptions } from "@tanstack/react-query";
import { authKeys } from "../../queries/auth/keys.ts";
import { selectOrg } from "../../server/functions/orgs/index.ts";

/** Switch org: the session (active org) is re-read; org-scoped caches are keyed by orgId. */
export const selectOrgMutationOptions = () =>
  mutationOptions({
    mutationKey: ["settings", "select-org"],
    mutationFn: (orgId: string) => selectOrg({ data: { orgId } }),
    onSuccess: (_data, _orgId, _result, { client }) =>
      client.invalidateQueries({ queryKey: authKeys.session() }),
  });
