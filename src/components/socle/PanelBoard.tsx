"use client";

import { Fragment, type CSSProperties, type ReactNode } from "react";
import { BoardSizeContext, setPanelView, usePanelView } from "./PanelView";
import { layOut, sizeOf, type PanelSize } from "./panel-board-layout";
import { kindInView, type PanelKind, type PanelView } from "./panel-view";
import { PanelRow, type PanelRowVariant } from "./PanelRow";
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
  /** The layout of the row in Both, as `PanelRow` takes it. */
  variant?: PanelRowVariant;
  align?: "stretch" | "start";
  className?: string;
  panels: readonly BoardPanel[];
}

const OTHER: Record<Exclude<PanelView, "both">, { missing: string; other: Exclude<PanelView, "both">; label: string }> = {
  charts: { missing: "No chart on this page", other: "tables", label: "Show tables" },
  tables: { missing: "No table on this page", other: "charts", label: "Show charts" },
};

/**
 * The panels of a section page, in the three views. Both draws the rows as given. Charts and Tables lay the panels of
 * that view out again (see `layOut`): nothing is hidden in place, so no hole and no height kept from a neighbour that
 * left. A panel out of the view is not mounted, so it asks for nothing. Goes inside a `PanelStack`, on a page whose
 * `ViewModeProvider` got `show`.
 */
export function PanelBoard({ rows }: { rows: readonly BoardRow[] }) {
  const view = usePanelView();

  if (view === "both") {
    return rows
      .filter((row) => row.panels.length > 0)
      .map(({ panels, ...row }) => (
        <PanelRow key={panels[0].key} {...row}>
          {panels.map((panel) => (
            <Fragment key={panel.key}>{panel.node}</Fragment>
          ))}
        </PanelRow>
      ));
  }

  const panels = rows.flatMap((row) => row.panels);
  const words = OTHER[view];
  const some = (wanted: PanelView) => panels.some((panel) => panel.kind !== "figures" && kindInView(panel.kind, wanted));
  return (
    <>
      {layOut(panels, view).map((row) => (
        <PanelRow key={row.panels[0].key} className={row.panels.length > 1 ? "min-[901px]:[grid-template-columns:var(--shares)]" : undefined} style={{ "--shares": row.shares.map((share) => `minmax(0,${share}fr)`).join(" ") } as CSSProperties}>
          {row.panels.map((panel) => (
            <BoardSizeContext.Provider key={panel.key} value={row.panels.length === 1 ? "wide" : sizeOf(panel)}>
              {panel.node}
            </BoardSizeContext.Provider>
          ))}
        </PanelRow>
      ))}
      {!some(view) && (
        <StatusLine title={words.missing} action={some(words.other) ? { label: words.label, onClick: () => setPanelView(words.other) } : undefined}>
          {some(words.other) ? `Its ${words.other} are in the other view.` : "It only has figures."}
        </StatusLine>
      )}
    </>
  );
}
