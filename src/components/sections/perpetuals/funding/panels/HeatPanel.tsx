"use client";

import { useCallback, useMemo, useState } from "react";
import { Figure, Figures } from "@/components/socle/Figure";
import { DexTag, splitMarketId } from "@/components/socle/DexTag";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { HeatGrid } from "@/components/socle/charts/HeatGrid";
import { formatCount, formatShare } from "@/lib/formatters/numberFormatting";
import type { FundingHeatDays, FundingHeatGrid, PerpsFundingHeat } from "@/services/perps";
import type { ReadState } from "../../shared/read";
import { dayMarks, heatBalance, heatBasisWords, heatFigures, HEAT_WINDOWS, rowsWithoutData, type HeatFigures } from "../heat-model";
import { axisLabels, describeCell, HeatTip, hourText, paintOf } from "../heat-parts";
import { useHistoryPanel } from "../useFundingPanel";
import { HeatScale } from "./HeatScale";
import { useMinWidth } from "../../shared/useMinWidth";
import { HistoryButton } from "../../shared/history/MarketHistory";

export type HeatRead = ReadState<PerpsFundingHeat>;

/** One hour in ms: a window ends where its last closed hour ends. */
const HOUR_MS = 3_600_000;
/** Rows drawn before "Show all": the grid is tall (16 px a row), so the page opens on the largest markets. */
const FIRST_ROWS = 20;
/** A row is as tall as the button that opens its history: 20 px with a pointer, 28 px on a phone (the thumb). */
const ROW_WIDE = 20;
const ROW_NARROW = 28;
/** The height of grid the Capture image keeps, in whole rows: more does not fit the image at the 14 px text floor. */
const CAPTURE_GRID_HEIGHT = 168;

const pick = (answer: PerpsFundingHeat) => answer.grid;
// A grid whose markets all lack a rate has nothing to draw: it says so instead of showing 60 empty rows.
const isEmpty = (data: FundingHeatGrid) => data.markets.every((market) => market.hours === 0);

const windowOf = (days: FundingHeatDays) => HEAT_WINDOWS.find((window) => window.value === days);

/**
 * The heat grid of the Funding tab: the hourly funding rate of the 60 markets with the most open interest over
 * 7 or 14 days, one cell per market and hour, the side in the hue and the size in the strength. It has its own
 * read (the backend rebuilds it once an hour), so the rest of the page never waits for it. A market the hourly
 * table does not reach yet is a row that says "No data", never a row of zeros. The name of a row opens that
 * market's hourly history.
 */
export function HeatPanel({ read }: { read: HeatRead }) {
  const state = useHistoryPanel(read, pick, { isEmpty });
  const [days, setDays] = useState<FundingHeatDays>(14);
  const [showAll, setShowAll] = useState(false);
  const grid = read.data?.grid.data ?? null;
  const figures = useMemo(() => (grid ? heatFigures(grid, days) : null), [grid, days]);
  const balance = useMemo(() => (figures ? heatBalance(figures) : null), [figures]);
  const shown = figures ? (showAll ? figures.rows.length : Math.min(FIRST_ROWS, figures.rows.length)) : 0;
  const marks = useMemo(() => (figures ? axisLabels(dayMarks(figures.times)) : []), [figures]);
  const basis = heatBasisWords(figures?.basis ?? null);
  const span = windowOf(days);
  const wide = useMinWidth(761);
  const rowHeight = wide ? ROW_WIDE : ROW_NARROW;

  const paint = useCallback((row: number, column: number) => paintOf(figures?.rows[row]?.rates[column]), [figures]);

  return (
    <Panel
      id="perps-funding-heat"
      title="Hourly funding"
      suffix={figures ? `${formatCount(figures.rows.length)} largest markets` : "largest markets"}
      control={<PanelSegment label="Window" options={HEAT_WINDOWS.map((window) => ({ value: String(window.value), label: window.label }))} value={String(days)} onChange={(value) => setDays(Number(value) as FundingHeatDays)} />}
      capture={{
        filename: "funding-hourly-heat",
        claim:
          balance && balance.hours > 0 && span
            ? `Over ${span.words}, longs paid in ${formatShare(balance.longsPaid, balance.hours)} of the market hours among the ${formatCount(balance.markets)} largest markets with a history.`
            : undefined,
      }}
      emptyLabel={state.emptyLabel ?? "No market has a history yet"}
      figures={
        figures &&
        balance && (
          <Figures>
            <Figure label="Longs paid" value={formatShare(balance.longsPaid, balance.hours)} sub={`${formatCount(balance.longsPaid)} of ${formatCount(balance.hours)} hours`} />
            <Figure size="sm" label="Markets with a history" value={formatCount(figures.withData)} sub={`of ${formatCount(figures.rows.length)}`} />
            <Figure size="sm" label="Window" value={span?.words ?? ""} sub={figures.times.length > 0 ? `to ${hourText(figures.times[figures.times.length - 1] + HOUR_MS)}` : ""} />
          </Figures>
        )
      }
      legend={
        figures && (
          <>
            <HeatScale />
            {basis && <span>{basis}</span>}
            <span>Hour in UTC</span>
            {rowsWithoutData(figures) > 0 && <span>{formatCount(rowsWithoutData(figures))} without data</span>}
          </>
        )
      }
      skeleton="block"
      reserveHeight={420}
      {...state}
    >
      {figures && grid && (
        <>
          <HeatGrid
            rowCount={shown}
            columnCount={figures.times.length}
            rowHeight={rowHeight}
            captureRows={Math.floor(CAPTURE_GRID_HEIGHT / rowHeight)}
            className="mb-1"
            label={`Hourly funding of the ${formatCount(figures.rows.length)} largest markets over ${span?.words ?? ""}`}
            paint={paint}
            isEmptyRow={(row) => !figures.rows[row]?.hasData}
            axis={marks}
            rowLabel={(row) => <HeatRowLabel figures={figures} row={row} size={rowHeight} />}
            describe={(row, column) => describeCell(figures, row, column)}
            tip={(row, column) => <HeatTip figures={figures} row={row} column={column} />}
          />
          {figures.rows.length > FIRST_ROWS && (
            <p data-capture-hide className="mt-3 flex flex-wrap items-center gap-3 text-[12px] leading-4 text-text-secondary">
              <span aria-live="polite">
                Showing {formatCount(shown)} of {formatCount(figures.rows.length)}
              </span>
              <button
                type="button"
                onClick={() => setShowAll((all) => !all)}
                className="focus-ring inline-flex h-6 items-center rounded-control border border-border-strong px-2.5 text-[12px] font-medium text-text-secondary hover:text-text-primary max-[760px]:h-9"
              >
                {showAll ? `Show ${formatCount(FIRST_ROWS)}` : `Show all ${formatCount(figures.rows.length)}`}
              </button>
            </p>
          )}
        </>
      )}
    </Panel>
  );
}

/** The name at the left of a row, and the button that opens its history. */
function HeatRowLabel({ figures, row, size }: { figures: HeatFigures; row: number; size: number }) {
  const market = figures.rows[row];
  if (!market) return null;
  const { name, dex } = splitMarketId(market.id);
  return (
    <>
      <span className={market.hasData ? "flex min-w-0 flex-1 items-center" : "flex min-w-0 flex-1 items-center text-text-tertiary"}>
        <span className="min-w-0 truncate">{name}</span>
        {dex && <DexTag>{dex}</DexTag>}
      </span>
      {market.hasData && <HistoryButton market={market.id} rowSize={size} />}
    </>
  );
}
