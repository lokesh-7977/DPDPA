import { createServerFn } from "@tanstack/react-start";
import { endSession } from "../../utils/session.server.ts";

/** Revokes the session at the API and clears this app's cookies. Safe when already signed out. */
export const logout = createServerFn({ method: "POST" }).handler(async () => {
  await endSession();
  return { ok: true as const };
});
