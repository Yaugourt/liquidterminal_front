import type { ViewMode } from "./view-mode";

/** What a section page shows: every panel, its charts only, or its tables only. */
export type PanelView = "both" | "charts" | "tables";

/** What a panel is. `figures` is a ribbon of key figures, `mixed` holds a chart and a table. */
export type PanelKind = "figures" | "chart" | "table" | "mixed";

/**
 * Query parameter that holds the choice: `?show=charts`, `?show=tables`. Both is the default and leaves no trace in
 * the URL. It is apart from `?view=report`, so the Report keeps its address and the choice is still there after it.
 */
export const SHOW_PARAM = "show";

/** Reads the choice out of a `searchParams` value. Plain function, usable in a server component. */
export function parsePanelView(value: string | string[] | undefined): PanelView {
  return value === "charts" || value === "tables" ? value : "both";
}

/** The address with the choice in it, its other parameters and its anchor kept. */
export function withPanelView(href: string, view: PanelView): string {
  if (view === "both") return href;
  const [address, anchor] = href.split("#", 2);
  const [path, query] = address.split("?", 2);
  const params = new URLSearchParams(query);
  params.set(SHOW_PARAM, view);
  return `${path}?${params}${anchor === undefined ? "" : `#${anchor}`}`;
}

/** True when a panel of this kind is on screen in this view. The figures stay in all three. */
export function kindInView(kind: PanelKind, view: PanelView): boolean {
  return view === "both" || kind === "figures" || kind === "mixed" || (kind === "chart") === (view === "charts");
}

/** True when what a panel of this kind shows is needed: the Report tells all of it, whatever view the address keeps. */
export function kindShown(kind: PanelKind, view: PanelView, mode: ViewMode): boolean {
  return mode === "report" || kindInView(kind, view);
}
