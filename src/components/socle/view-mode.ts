/** The two ways to read a page: the live screen, or the Report (same page on paper). */
export type ViewMode = "screen" | "report";

/** Query parameter that holds the mode: `?view=report`. Screen is the default and leaves no trace in the URL. */
export const VIEW_PARAM = "view";

/**
 * Reads a mode out of a `searchParams` value. Plain function, usable in a
 * server component: the page reads `?view=` and hands it to `ViewModeProvider`.
 */
export function parseViewMode(value: string | string[] | undefined): ViewMode {
  return value === "report" ? "report" : "screen";
}
