import { useDataFetching } from "@/hooks/useDataFetching";
import { fetchProjectsOverview } from "../api";
import type { ProjectsOverview } from "../types";

/** The Overview is read again this often (docs/DATA_BUDGET.md BK-R-95): the backend builds it at most every 5 minutes. */
export const PROJECTS_OVERVIEW_POLL_MS = 300_000;

/** The Projects Overview, read every 5 minutes while the page is mounted. A failed refresh keeps the previous answer, `isStale` true. */
export function useProjectsOverview() {
  return useDataFetching<ProjectsOverview>({
    fetchFn: fetchProjectsOverview,
    refreshInterval: PROJECTS_OVERVIEW_POLL_MS,
    dependencies: [],
    maxRetries: 0,
  });
}
