import { failureOf } from "@/services/api/error-handler";

/**
 * A read of a route an older back may not have: a 404 is an answer (`missing`), so that the panel is not drawn instead of
 * saying its read failed. Any other failure stays one.
 */
export async function orMissing<T>(read: () => Promise<T>, missing: T): Promise<T> {
  try {
    return await read();
  } catch (error) {
    if (failureOf(error).status === 404) return missing;
    throw error;
  }
}
