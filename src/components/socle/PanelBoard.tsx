"use client";

import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/utils";
import { KeptMounted } from "./KeptMounted";
import { BoardSizeContext, setPanelView, usePanelView } from "./PanelView";
import { placeRows, placeView, sizeOf, type Cell, type PanelSize } from "./panel-board-layout";
import { kindInView, type PanelKind, type PanelView } from "./panel-view";
import { SHORT_PANEL, THIRDS_FOOT, type PanelRowVariant } from "./PanelRow";
import { StatusLine } from "./StatusLine";

export interface BoardPanel {
  key: string;
  /** What the panel is. A table with a small line or a bar in its rows is still a `table`. */
  kind: PanelKind;
  /**
   * The room it takes in Charts and in Tables (see `PanelSize`). By default a chart is `medium`, a table is `wide`. Give
   * `small` or `medium` to a table of four columns at most: the whole width would only spread it out.
   */
  size?: PanelSize;
  node: ReactNode;
}

export interface BoardRow {
  /** The layout of the row in Both, the same as for `PanelRow`. A row that lost a panel is shared by those left. */
  variant?: PanelRowVariant;
  align?: "stretch" | "start";
  panels: readonly BoardPanel[];
}

const OTHER: Record<Exclude<PanelView, "both">, { missing: string; other: Exclude<PanelView, "both">; label: string }> = {
  charts: { missing: "No chart on this page", other: "tables", label: "Show tables" },
  tables: { missing: "No table on this page", other: "charts", label: "Show charts" },
};

/**
 * The panels of a section page, in the three views. Both draws the rows as given. Charts and Tables lay the panels of
 * that view out again (see `layOut`): no hole and no height kept from a neighbour that left. Every panel is a direct
 * child of one grid, placed by its key, so a panel that is in two views is the same one in both: its sort, its search
 * and its period stay. A panel out of the view asks for nothing: never shown, it is not mounted; shown before, it is
 * hidden with its effects stopped (see `KeptMounted`). Goes inside a `PanelStack`, on a page whose `ViewModeProvider`
 * got `show`.
 */
export function PanelBoard({ rows }: { rows: readonly BoardRow[] }) {
  const view = usePanelView();
  const panels = rows.flatMap((row) => row.panels);
  if (panels.length === 0) return null;

  const placed = view === "both" ? placeRows(rows) : placeView(panels, view);
  const alone = new Set(placed.filter((cell) => placed.every((other) => other === cell || other.row !== cell.row)));
  const rowOf = new Map(rows.flatMap((row) => row.panels.map((panel) => [panel.key, row] as const)));
  const put = new Set(placed.map((cell) => cell.panel.key));
  const cells: Array<{ panel: BoardPanel; cell: Cell<BoardPanel> | null }> = [
    ...placed.map((cell) => ({ panel: cell.panel, cell })),
    ...panels.filter((panel) => !put.has(panel.key)).map((panel) => ({ panel, cell: null })),
  ];
  const some = (wanted: PanelView) => panels.some((panel) => panel.kind !== "figures" && kindInView(panel.kind, wanted));

  return (
    <>
      <div data-panel-board className="grid grid-cols-1 gap-[var(--page-gut)] [--col-side:400px] max-[1320px]:[--col-side:360px]">
        {cells.map(({ panel, cell }) => {
          const row = view === "both" ? rowOf.get(panel.key) : undefined;
          return (
            <KeptMounted key={panel.key} shown={cell !== null}>
              <div
                style={cell ? ({ "--row": cell.row, "--left": cell.left, "--width": cell.width } as CSSProperties) : undefined}
                className={cn(
                  "grid min-w-0 grid-cols-1 min-[901px]:col-start-1 min-[901px]:ml-[var(--left)] min-[901px]:w-[var(--width)] min-[901px]:[grid-row:var(--row)]",
                  SHORT_PANEL,
                  row?.align === "start" && "self-start",
                  row?.variant === "thirds" && THIRDS_FOOT
                )}
              >
                <BoardSizeContext.Provider value={view === "both" || !cell ? null : alone.has(cell) ? "wide" : sizeOf(panel)}>{panel.node}</BoardSizeContext.Provider>
              </div>
            </KeptMounted>
          );
        })}
      </div>
      {view !== "both" && !some(view) && (
        <StatusLine title={OTHER[view].missing} action={some(OTHER[view].other) ? { label: OTHER[view].label, onClick: () => setPanelView(OTHER[view].other) } : undefined}>
          {some(OTHER[view].other) ? `Its ${OTHER[view].other} are in the other view.` : "It only has figures."}
        </StatusLine>
      )}
    </>
  );
}
