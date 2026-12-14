import { notFound } from "@tanstack/react-router";
import { ApiError } from "../integrations/dpdpa-api/errors.ts";

/**
 * API 404 → router notFound(), so a detail page of a record that is gone (or belongs to another
 * org after a switch) renders the not-found screen instead of an error.
 */
export async function orNotFound<T>(work: Promise<T>): Promise<T> {
  try {
    return await work;
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) throw notFound();
    throw err;
  }
}
