import { ConvexError } from "convex/values";

// Convex hides plain error text in production; ConvexError carries the
// user-facing message in `data`, so surface it as `message`.
export function toUserError(error: unknown): Error {
  if (error instanceof ConvexError && typeof error.data === "string") {
    error.message = error.data;
    return error;
  }
  return error instanceof Error ? error : new Error(String(error));
}
