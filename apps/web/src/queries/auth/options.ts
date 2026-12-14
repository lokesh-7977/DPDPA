import { queryOptions } from "@tanstack/react-query";
import { appConfig } from "../../config/app.config.ts";
import { getSession, previewInvitation } from "../../server/functions/auth/index.ts";
import { authKeys } from "./keys.ts";

/** Signed-in user + active org (null when signed out). Read by guards and the app shell. */
export const sessionQueryOptions = () =>
  queryOptions({
    queryKey: authKeys.session(),
    queryFn: () => getSession(),
    staleTime: appConfig.sessionStaleMs,
  });

/** What an invitation token is for (public). Tokens are single-use: never refetched. */
export const invitationQueryOptions = (token: string) =>
  queryOptions({
    queryKey: authKeys.invitation(token),
    queryFn: () => previewInvitation({ data: { token } }),
    staleTime: Infinity,
    retry: false,
  });
