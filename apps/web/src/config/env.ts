import "@tanstack/react-start/server-only";
import { z } from "zod";

const EnvSchema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  /** Base URL of apps/api, reached server-to-server only (the browser never calls it). */
  API_URL: z.url().default("http://localhost:3002"),
  /** Exact origin this app is served from; non-GET requests from any other origin are refused. */
  APP_ORIGIN: z.url().default("http://localhost:3000"),
});

export type ServerEnv = z.infer<typeof EnvSchema>;

let cached: ServerEnv | undefined;

/**
 * Server env, validated on first use. Read inside handlers / middleware, never at module scope
 * (module scope runs before any request exists).
 */
export function serverEnv(): ServerEnv {
  if (cached) return cached;
  const parsed = EnvSchema.safeParse(process.env);
  if (!parsed.success) {
    throw new Error(`Invalid server environment: ${z.prettifyError(parsed.error)}`);
  }
  if (parsed.data.NODE_ENV === "production" && !process.env.API_URL) {
    throw new Error("API_URL is required in production");
  }
  cached = parsed.data;
  return cached;
}
