import { get } from "@/services/api/axios-config";
import { ENDPOINTS } from "@/services/api/constants";
import { withErrorHandling } from "@/services/api/error-handler";
import { parseProjectsOverview } from "./parse";
import type { ProjectsOverview } from "./types";

interface Envelope {
  data: unknown;
}

/**
 * The figures of the Projects Overview, one block per panel. The backend builds the answer at most every 5 minutes and
 * sends an ETag with `Cache-Control: no-cache`, so a poll that finds the same figures gets a 304. A 503
 * (`PROJECTS_OVERVIEW_UNAVAILABLE`, `PROJECTS_DISABLED`) is thrown like any failure, with no transport retry: the page
 * shows one status line with a Retry, and the poll asks again by itself.
 */
export const fetchProjectsOverview = async (signal?: AbortSignal): Promise<ProjectsOverview> => {
  return withErrorHandling(async () => {
    const response = await get<Envelope>(ENDPOINTS.PROJECTS_OVERVIEW, undefined, { signal, retryOnError: false });
    return parseProjectsOverview(response.data);
  }, "fetching the projects overview");
};
