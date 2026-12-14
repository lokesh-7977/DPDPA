import { createFileRoute } from "@tanstack/react-router";
import { serverEnv } from "../../config/env.ts";
import { safeAppRedirect } from "../../features/integrations/utils/integrations.ts";
import { forwardedHeaders } from "../../server/integrations/dpdpa-api/client.server.ts";
import { GITHUB_INSTALL_COOKIE } from "../../server/functions/integrations/integrations.ts";

/** Query parameters GitHub sends back after an install; nothing else is forwarded. */
const PASS = ["installation_id", "setup_action", "state", "code"] as const;

function cookieValue(header: string | null, name: string): string | null {
  for (const part of (header ?? "").split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === name) return v.join("=") || null;
  }
  return null;
}

/**
 * GitHub App "Setup URL" (point it at `${APP_ORIGIN}/github/setup`). GitHub sends the browser
 * here after an install; this server hands the query and the install nonce cookie (set by
 * githubInstallLink) to the API's /github/setup, which checks them and links the installation,
 * then follows the API's redirect back into this app. Only same-origin redirects are followed.
 */
export const Route = createFileRoute("/github/setup")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const env = serverEnv();
        const incoming = new URL(request.url).searchParams;
        const q = new URLSearchParams();
        for (const k of PASS) {
          const v = incoming.get(k);
          if (v !== null && v.length <= 200) q.set(k, v);
        }
        const nonce = cookieValue(request.headers.get("cookie"), GITHUB_INSTALL_COOKIE);
        const clear = `${GITHUB_INSTALL_COOKIE}=; Path=/github; Max-Age=0; HttpOnly; SameSite=Lax${env.NODE_ENV === "production" ? "; Secure" : ""}`;
        let target = "/integrations/github?github=failed";
        try {
          const res = await fetch(new URL(`/github/setup?${q}`, env.API_URL), {
            redirect: "manual",
            headers: {
              ...forwardedHeaders(),
              ...(nonce && /^[\w-]{1,200}$/.test(nonce) ? { cookie: `${GITHUB_INSTALL_COOKIE}=${nonce}` } : {}),
            },
          });
          if (res.status >= 300 && res.status < 400) target = safeAppRedirect(res.headers.get("location"), env.APP_ORIGIN);
        } catch {
          target = "/integrations/github?github=unavailable";
        }
        return new Response(null, { status: 302, headers: { Location: target, "Set-Cookie": clear, "Cache-Control": "no-store" } });
      },
    },
  },
});
