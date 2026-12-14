import { QueryClient } from "@tanstack/react-query";
import { isNotFound, isRedirect } from "@tanstack/react-router";
import { appConfig } from "../config/app.config.ts";

/**
 * One QueryClient per router (src/router.tsx creates it per request on the server, once in the
 * browser). Never a module-level singleton: on the server that would share users' data.
 */
export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: appConfig.defaultStaleMs,
        // Redirects / not-found are answers, not failures: never retried.
        retry: (count, error) => !isRedirect(error) && !isNotFound(error) && count < 1,
        // Structural sharing keeps references stable, so memoized children skip re-renders.
        structuralSharing: true,
      },
      mutations: { retry: false },
    },
  });
}
