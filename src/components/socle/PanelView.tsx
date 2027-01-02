"use client";

import { createContext, useContext, useSyncExternalStore, type ReactNode } from "react";
import { useMeasuredHeight } from "./charts/useMeasuredHeight";
import { kindShown, parsePanelView, SHOW_PARAM, type PanelView } from "./panel-view";
import type { PanelSize } from "./panel-board-layout";
import { KeptMounted } from "./KeptMounted";
import { useViewMode } from "./useViewMode";
import { readAddress, subscribeToAddress, writeAddress } from "./view-address";

/** The choice the server rendered, for the first client render to agree with it. Null: the page has no three views. */
const ServerShowContext = createContext<PanelView | null>(null);

/** Set by `ViewModeProvider` when the page gives it `show`: the page has the three views. */
export const PanelViewProvider = ServerShowContext.Provider;

const readUrlShow = (): PanelView => parsePanelView(readAddress(SHOW_PARAM));

/** The choice written in the address, on any page: the tabs of a section carry it from one page to the next. */
export function useAddressPanelView(): PanelView {
  const server = useContext(ServerShowContext) ?? "both";
  return useSyncExternalStore(subscribeToAddress, readUrlShow, () => server);
}

/** True on a page that has the three views. */
export function useHasPanelViews(): boolean {
  return useContext(ServerShowContext) !== null;
}

/** What the page shows: `both` on a page that does not have the three views, whatever its address says. */
export function usePanelView(): PanelView {
  const view = useAddressPanelView();
  return useHasPanelViews() ? view : "both";
}

export function setPanelView(view: PanelView): void {
  if (view !== readUrlShow()) writeAddress(SHOW_PARAM, view === "both" ? null : view);
}

/**
 * For the `enabled` of a read the page makes itself (`useDataFetching`): false while no panel of this kind is on screen.
 * Always true in Report, which tells the charts and the tables whatever `?show=` the address keeps.
 * Call it in a component UNDER the `ViewModeProvider`: above it, and on a page without the three views, it is always true.
 */
export function usePanelShows(kind: "chart" | "table"): boolean {
  return kindShown(kind, usePanelView(), useViewMode());
}

/** The chart of a `mixed` panel: put away in Tables (see `KeptMounted`). */
export function ChartPart({ children }: { children: ReactNode }) {
  return <KeptMounted shown={usePanelShows("chart")}>{children}</KeptMounted>;
}

/** The table of a `mixed` panel: put away in Charts. */
export function TablePart({ children }: { children: ReactNode }) {
  return <KeptMounted shown={usePanelShows("table")}>{children}</KeptMounted>;
}

/** How many rows a table draws: more of them in Tables, where it has the page to itself. Only rows the answer already holds. */
export function useViewRows(rows: number, inTables: number): number {
  return usePanelView() === "tables" ? inTables : rows;
}

/** The size the board gave the panel in Charts or Tables; null in Both and outside a board. */
export const BoardSizeContext = createContext<PanelSize | null>(null);

/** Height a chart takes at least in Charts, by the room its panel has. */
const CHART_HEIGHT: Record<PanelSize, number> = { wide: 340, medium: 300, small: 260 };

/**
 * The box of a chart whose height the page may change. In Both the chart keeps its own `height`. In Charts it takes a
 * taller one, and grows until its panel ends level with its neighbours, so no panel shows an empty band. It grows only
 * in a column: every box between the `Panel` and the `ChartFill` must be `flex min-h-0 flex-1 flex-col`.
 */
export function ChartFill({ height, children }: { height: number; children: (height: number) => ReactNode }) {
  const size = useContext(BoardSizeContext);
  const view = usePanelView();
  if (view !== "charts" || size === null) return <>{children(height)}</>;
  return <GrowingChart own={height} least={Math.max(height, CHART_HEIGHT[size])}>{children}</GrowingChart>;
}

/** The growing box itself, for the kit only: a page uses `ChartFill`, or `EvenFill` for a chart that shares its row. */
export function GrowingChart({ own, least, children }: { own: number; least: number; children: (height: number) => ReactNode }) {
  const [box, measured] = useMeasuredHeight<HTMLDivElement>();
  // The chart is laid over the box, never inside its flow: its own height would otherwise set the height it reads.
  // A Capture gives the box the chart's own height while it copies the panel (`data-capture-height`), as in All: a
  // chart grown for the page does not fit in the image.
  return (
    <div ref={box} data-capture-height={own} className="relative min-w-0 flex-1" style={{ minHeight: least }}>
      <div className="absolute inset-x-0 top-0">{children(measured || least)}</div>
    </div>
  );
}
