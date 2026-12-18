import { useCallback } from "react";
import { useDataFetching } from "@/hooks/useDataFetching";
import { directoryParams, fetchProjectPage, fetchProjectsDirectory } from "../catalogue";
import type { DirectoryQuery, ProjectPage, ProjectsDirectory } from "../catalogue-types";

/** The Directory and the project pages are read again this often (docs/DATA_BUDGET.md BK-R-96, BK-R-97). */
export const PROJECTS_CATALOGUE_POLL_MS = 300_000;

/** One page of the Directory for a query; a new query reads again at once. */
export function useProjectsDirectory(query: DirectoryQuery) {
  const key = JSON.stringify(directoryParams(query));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const fetchFn = useCallback((signal?: AbortSignal) => fetchProjectsDirectory(query, signal), [key]);
  return useDataFetching<ProjectsDirectory>({ fetchFn, refreshInterval: PROJECTS_CATALOGUE_POLL_MS, dependencies: [key], maxRetries: 0 });
}

/** The page of one project. */
export function useProjectPage(slug: string) {
  const fetchFn = useCallback((signal?: AbortSignal) => fetchProjectPage(slug, signal), [slug]);
  return useDataFetching<ProjectPage>({ fetchFn, refreshInterval: PROJECTS_CATALOGUE_POLL_MS, dependencies: [slug], maxRetries: 0 });
}
