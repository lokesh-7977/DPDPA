import { createStart } from "@tanstack/react-start";
import { csrfMiddleware } from "./server/middleware/csrf.middleware.ts";

/** Global Start config: request middleware runs for every request (SSR, server functions). */
export const startInstance = createStart(() => ({
  requestMiddleware: [csrfMiddleware],
}));
