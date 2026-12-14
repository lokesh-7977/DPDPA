import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { apiRaw } from "../../../../../server/integrations/dpdpa-api/raw.server.ts";
import { resolveAccessToken } from "../../../../../server/utils/session.server.ts";

const Params = z.object({ orgId: z.uuid(), artifactId: z.uuid() });

/** Headers of the API's download kept on the way to the browser. */
const PASS = ["content-type", "content-disposition", "content-length", "x-content-sha256"];

/**
 * File download (PDF reports, evidence packs, access packs, exports). The browser follows a plain
 * link here; this server adds the session's bearer token and streams the API's response. The API
 * checks membership of the org and that the artifact belongs to it.
 */
export const Route = createFileRoute("/api/orgs/$orgId/artifacts/$artifactId")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const p = Params.safeParse(params);
        if (!p.success) return new Response("Not found", { status: 404 });
        const accessToken = await resolveAccessToken();
        if (!accessToken) {
          return new Response(null, { status: 302, headers: { Location: "/login" } });
        }
        const res = await apiRaw(`/orgs/${p.data.orgId}/artifacts/${p.data.artifactId}`, {
          method: "GET",
          accessToken,
        });
        if (!res.ok) {
          const text =
            res.status === 404 ? "File not found" : res.status === 403 ? "Not allowed" : "Download failed";
          return new Response(text, { status: res.status === 401 ? 403 : res.status });
        }
        const headers = new Headers({ "Cache-Control": "no-store" });
        for (const h of PASS) {
          const v = res.headers.get(h);
          if (v) headers.set(h, v);
        }
        return new Response(res.body, { status: 200, headers });
      },
    },
  },
});
