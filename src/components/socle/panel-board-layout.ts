import { kindInView, type PanelKind, type PanelView } from "./panel-view";

/** The room a panel takes in Charts and in Tables: `wide` alone on its row, `medium` two a row, `small` three a row. */
export type PanelSize = "wide" | "medium" | "small";

/** Share of a row, out of six. */
const SHARE: Record<PanelSize, number> = { wide: 6, medium: 3, small: 2 };

export interface Placed {
  kind: PanelKind;
  size?: PanelSize;
}

export interface LaidRow<P> {
  panels: P[];
  /** Relative width of each panel. */
  shares: number[];
}

/** A chart reads well at half a page, a table with its columns needs the whole of it. */
export const sizeOf = (panel: Placed): PanelSize => panel.size ?? (panel.kind === "chart" ? "medium" : "wide");

/**
 * The rows of a page in Charts or in Tables: the figures first, one a row, then the panels of the view in the order of
 * the page. A row that is not full is widened, never left with a hole, and a last panel alone under a row of three
 * takes one of them with it (four small panels are two and two, not three and one).
 */
export function layOut<P extends Placed>(panels: readonly P[], view: Exclude<PanelView, "both">): LaidRow<P>[] {
  const shown = panels.filter((panel) => kindInView(panel.kind, view));
  const figures = shown.filter((panel) => panel.kind === "figures");
  const rows: P[][] = [];
  let run: P[][] = [];
  const total = (row: readonly P[]) => row.reduce((sum, panel) => sum + SHARE[sizeOf(panel)], 0);
  const close = () => {
    const last = run[run.length - 1];
    const before = run[run.length - 2];
    if (last?.length === 1 && before?.length === 3) last.unshift(...before.splice(2, 1));
    rows.push(...run);
    run = [];
  };
  for (const panel of shown) {
    if (panel.kind === "figures") continue;
    if (sizeOf(panel) === "wide") {
      close();
      rows.push([panel]);
      continue;
    }
    const row = run[run.length - 1];
    if (row && total(row) + SHARE[sizeOf(panel)] <= SHARE.wide) row.push(panel);
    else run.push([panel]);
  }
  close();
  return [...figures.map((panel) => [panel]), ...rows].map((row) => ({ panels: row, shares: row.map((panel) => SHARE[sizeOf(panel)]) }));
}
