import { createMiddleware } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { serverEnv } from "../../config/env.ts";

/**
 * Request middleware (registered in src/start.ts): a non-GET request must come from this app's
 * own origin. SameSite=Lax blocks most cross-site POSTs; this also covers sibling subdomains.
 * Compares the full origin (scheme + host + port).
 */
export const csrfMiddleware = createMiddleware().server(async ({ next }) => {
  const request = getRequest();
  if (request.method !== "GET" && request.method !== "HEAD") {
    const origin = request.headers.get("origin");
    const allowed = new URL(serverEnv().APP_ORIGIN).origin;
    if (!origin || origin !== allowed) {
      return new Response("Origin not allowed", { status: 403 });
    }
  }
  return next();
});
