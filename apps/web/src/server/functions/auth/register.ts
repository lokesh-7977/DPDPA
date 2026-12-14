import { createServerFn } from "@tanstack/react-start";
import { InvitationTokenSchema, RegisterSchema } from "../../../features/auth/schemas/index.ts";
import { createApi, unwrap } from "../../integrations/dpdpa-api/client.server.ts";
import {
  resolveAccessToken,
  sessionFrom,
  writeActiveOrg,
  writeSession,
} from "../../utils/session.server.ts";

/** API access-token lifetime when the accept response does not state it (15 min). */
const ACCESS_TTL_SECONDS = 900;

/**
 * Accounts are created only through an invitation (there is no open sign-up): this previews
 * the invitation behind the emailed token.
 */
export const previewInvitation = createServerFn({ method: "POST" })
  .validator(InvitationTokenSchema)
  .handler(async ({ data }) => unwrap(await createApi().invitations.preview.$post({ json: data })));

/**
 * Accept an invitation. New email: name + password create the account and sign it in.
 * Existing account: the signed-in user's token is sent and the membership is added.
 */
export const register = createServerFn({ method: "POST" })
  .validator(RegisterSchema)
  .handler(async ({ data }) => {
    const accessToken = await resolveAccessToken();
    const res = await createApi(accessToken ?? undefined).invitations.accept.$post({ json: data });
    const body = await unwrap(res);
    if (body.accessToken) {
      const session = sessionFrom(res.headers, {
        accessToken: body.accessToken,
        expiresIn: ACCESS_TTL_SECONDS,
      });
      if (session) writeSession(session);
    }
    writeActiveOrg(body.orgId);
    return { orgId: body.orgId, role: body.role };
  });
