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

/** The columns of a row in Both (see `PanelRow`). */
export type RowVariant = "full" | "halves" | "thirds" | "main-side";

const COLUMNS: Record<RowVariant, number> = { full: 1, halves: 2, thirds: 3, "main-side": 2 };

/** Where a panel stands from 901 px: its row, and its left edge and width as CSS lengths. Under that, one a row in the same order. */
export interface Cell<P> {
  panel: P;
  row: number;
  left: string;
  width: string;
}

const GUT = "var(--page-gut)";

/** One row shared by the panels in proportion to `shares`, one gutter apart. */
function shareRow<P>(panels: readonly P[], shares: readonly number[], row: number): Cell<P>[] {
  const total = shares.reduce((sum, share) => sum + share, 0);
  const room = `(100% - ${panels.length - 1} * ${GUT})`;
  let before = 0;
  return panels.map((panel, index) => {
    const cell = { panel, row, left: `calc(${room} * ${before} / ${total} + ${index} * ${GUT})`, width: `calc(${room} * ${shares[index]} / ${total})` };
    before += shares[index];
    return cell;
  });
}

/** The panels of Both, row by row as the page wrote them. A row with fewer panels than its layout has columns is shared by those it has. */
export function placeRows<P>(rows: ReadonlyArray<{ variant?: RowVariant; panels: readonly P[] }>): Cell<P>[] {
  const cells: Cell<P>[] = [];
  let line = 0;
  for (const { variant = "full", panels } of rows) {
    for (let at = 0; at < panels.length; at += COLUMNS[variant]) {
      const row = panels.slice(at, at + COLUMNS[variant]);
      line += 1;
      if (variant === "main-side" && row.length === 2) {
        cells.push({ panel: row[0], row: line, left: "0px", width: `calc(100% - var(--col-side) - ${GUT})` }, { panel: row[1], row: line, left: "calc(100% - var(--col-side))", width: "var(--col-side)" });
      } else cells.push(...shareRow(row, row.map(() => 1), line));
    }
  }
  return cells;
}

/** The panels of Charts or of Tables, laid out again by `layOut`. */
export const placeView = <P extends Placed>(panels: readonly P[], view: Exclude<PanelView, "both">): Cell<P>[] => layOut(panels, view).flatMap((row, index) => shareRow(row.panels, row.shares, index + 1));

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
