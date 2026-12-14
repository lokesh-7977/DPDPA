import type { ApiErrorCode } from "api/client";

/** A non-2xx API response, with the envelope's code / issues. Plain class: safe in tests. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: ApiErrorCode | "NETWORK_ERROR" | "ERROR",
    message: string,
    readonly issues?: unknown,
    readonly details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "ApiError";
  }
}
