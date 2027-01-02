import { kindInView, type PanelKind, type PanelView } from "@/components/socle/panel-view";

/**
 * The drawings of a view that are not there (not read yet, or with nothing to draw), when not one is left: the page then
 * says so itself. Empty in the other cases, and in Both, where every panel has its own line. Figures are not drawings.
 */
export function absentIn<E extends { kind: PanelKind }>(entries: readonly E[], view: PanelView, isAbsent: (entry: E) => boolean): E[] {
  if (view === "both") return [];
  const drawings = entries.filter((entry) => entry.kind !== "figures" && kindInView(entry.kind, view));
  return drawings.every(isAbsent) ? drawings : [];
}
