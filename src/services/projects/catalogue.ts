import { get } from "@/services/api/axios-config";
import { ENDPOINTS } from "@/services/api/constants";
import { withErrorHandling } from "@/services/api/error-handler";
import { parseProjectPage, parseProjectsDirectory } from "./catalogue-parse";
import type { DirectoryQuery, ProjectPage, ProjectsDirectory } from "./catalogue-types";

interface Envelope {
  data: unknown;
}

/** The query string of a Directory read: only what differs from the defaults. */
export function directoryParams(query: DirectoryQuery): Record<string, string> {
  const params: Record<string, string> = {};
  if (query.q.trim() !== "") params.q = query.q.trim();
  if (query.category) params.category = query.category;
  if (query.data !== "all") params.data = query.data;
  if (query.sort !== "name") params.sort = query.sort;
  if (query.page > 1) params.page = String(query.page);
  if (query.limit !== 50) params.limit = String(query.limit);
  return params;
}

/** One page of the Directory: the back filters, sorts and pages, so the client never holds the whole list. */
export const fetchProjectsDirectory = async (query: DirectoryQuery, signal?: AbortSignal): Promise<ProjectsDirectory> =>
  withErrorHandling(async () => {
    const response = await get<Envelope>(ENDPOINTS.PROJECTS_DIRECTORY, directoryParams(query), { signal, retryOnError: false });
    return parseProjectsDirectory(response.data);
  }, "fetching the projects directory");

/** The page of one project. A 404 (`PROJECT_NOT_FOUND`) is thrown with its status for the page to say so. */
/** The message a 404 is thrown with: the data hook keeps only the message of an error, so the page reads this one. */
export const PROJECT_NOT_FOUND_MESSAGE = "No project has this address";

export const fetchProjectPage = async (slug: string, signal?: AbortSignal): Promise<ProjectPage> => {
  try {
    return await withErrorHandling(async () => {
      const response = await get<Envelope>(`${ENDPOINTS.PROJECTS_PAGE}/${encodeURIComponent(slug)}`, undefined, { signal, retryOnError: false });
      return parseProjectPage(response.data);
    }, "fetching a project page");
  } catch (error) {
    const value = error as { code?: string; response?: { status?: number } } | null;
    if (value?.code === "NOT_FOUND" || value?.response?.status === 404) throw new Error(PROJECT_NOT_FOUND_MESSAGE);
    throw error;
  }
};
