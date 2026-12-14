import type { QueryClient } from "@tanstack/react-query";
import type { AnyRouter } from "@tanstack/react-router";
import { setupRouterSsrQueryIntegration } from "@tanstack/react-router-ssr-query";

/**
 * Wires Query into the router: QueryClientProvider, SSR dehydrate → client hydrate (data
 * fetched by loaders on the server is not fetched again in the browser), streaming, and
 * redirect() thrown from queries / mutations.
 */
export function setupQueryIntegration(router: AnyRouter, queryClient: QueryClient): void {
  setupRouterSsrQueryIntegration({ router, queryClient });
}
