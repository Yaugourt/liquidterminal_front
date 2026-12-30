"use client";

import { Fragment, useState, type ReactNode } from "react";
import type { DoorTarget } from "@/components/socle/DoorLink";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { ChartFill, ChartPart, TablePart, usePanelView } from "@/components/socle/PanelView";
import type { Deviation, HistoryRange, SupplySymbol } from "@/services/stable";
import { Fig, Figs, QuietButton, ReadNotes, Val } from "../bits";
import { deviationRows, DEVIATION_COLUMNS } from "../deviation-rows";
import { DeviationChart } from "../DeviationChart";
import { FoldTable } from "../FoldTable";
import { countText, gapText, plural, pointText, RANGE_OPTIONS, sizeText, symbolOptions, usdText } from "../format";
import { Key } from "../ink";
import type { PanelOf } from "../panel";
import { cn } from "@/lib/utils";

interface DeviationPanelProps extends PanelOf<{ rows: readonly Deviation[] }> {
  id: string;
  range: HistoryRange;
  onRange: (range: HistoryRange) => void;
  door?: DoorTarget;
  height?: number;
  legend?: ReactNode;
  /** The closes by window as a table with the chart (a `mixed` panel): the picked stablecoin in All, every one in Tables. */
  closes?: boolean;
}

/** The closes of a pair against one dollar: its worst counted close, how many are beyond 0.2 % and how many do not count. */
export function DeviationPanel({ block, state, id, range, onRange, door, height = 260, legend, closes = false }: DeviationPanelProps) {
  const view = usePanelView();
  // Tables alone: the window of the chart says nothing there, the table holds them all.
  const tables = closes && view === "tables";
  const [picked, setPicked] = useState<SupplySymbol | null>(null);
  const rows = block?.data?.rows ?? [];
  const row = rows.find((one) => one.symbol === picked) ?? rows[0] ?? null;
  // The answer of the range before stays on screen, under its own name, until the one asked for is there.
  const shown = row?.series.range ?? range;
  const waiting = row !== null && shown !== range;
  const figures = row?.windows[shown] ?? null;
  const largest = figures?.largestCounted ?? null;
  const step = row?.series.step ?? "hour";
  const other = figures?.largestAny && largest && figures.largestAny.at !== largest.at ? figures.largestAny : null;
  const readAt = block?.readAt ?? null;
  // Without its table the panel is a chart, shown or not by the board.
  const Chart = closes ? ChartPart : Fragment;
  return (
    <Panel
      id={id}
      title={tables ? "Closes against $1, by window" : "Deviation from $1"}
      suffix={tables ? "hourly to 90 days, daily over every day" : row ? `${row.symbol}, ${step === "hour" ? "hourly" : "daily"} closes` : undefined}
      {...state}
      status={row && !figures ? "empty" : state.status}
      emptyLabel="No candle read for this window"
      control={
        !tables && (
        <>
          {rows.length > 1 && row && <PanelSegment label="Stablecoin" options={symbolOptions(rows.map((one) => one.symbol))} value={row.symbol} onChange={setPicked} />}
          <PanelSegment label="Window" options={RANGE_OPTIONS} value={range} onChange={onRange} />
        </>
        )
      }
      controlWraps
      reserveHeight={260}
      figures={
        !tables &&
        figures && (
          <Figs>
            <Fig lead label="Largest counted" value={<Val text={gapText(largest?.gapBp)} reason="No close counts in this window" />} sub={largest ? `${pointText(largest.at, readAt)}, ${usdText(largest.usd)} in ${plural(largest.trades, "trade")}` : undefined} />
            <Fig label="Beyond 0.2%" value={`${countText(figures.beyond20bp)} of ${countText(figures.counted)}`} sub={`${step}s counted`} />
            <Fig label="Beyond 1%" value={`${countText(figures.beyond100bp)} of ${countText(figures.counted)}`} sub={`${step}s counted`} />
            <Fig label="Not counted" value={`${countText(figures.notCounted)} of ${countText(figures.slots)}`} sub={`${countText(figures.withoutTrade)} without a trade`} />
          </Figs>
        )
      }
      legend={
        row &&
        figures && (
          <>
            {!tables && <Key ink="white">{`Close of the ${step}`}</Key>}
            <Key ink={tables ? undefined : "dim"} fill="gap">{`Not counted: under ${row.countedFrom.trades} trades or ${sizeText(row.countedFrom.usd)}`}</Key>
            {!tables && other && <Key>{`Largest of any ${step}: ${gapText(other.gapBp)}, ${usdText(other.usd)} in ${plural(other.trades, "trade")}`}</Key>}
            {waiting && <Key>{state.status === "stale" ? "The window asked for could not be read" : "Reading the window asked for"}</Key>}
            {waiting && state.status === "stale" && <QuietButton onClick={state.onRetry}>Retry</QuietButton>}
            {legend}
            <ReadNotes block={block} />
          </>
        )
      }
      door={door}
    >
      {row && figures && (
        <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-4">
          <Chart>
            <div className={cn("flex min-h-0 min-w-0 flex-1 flex-col", waiting && "opacity-50")}>
              <ChartFill height={height}>{(tall) => <DeviationChart key={`${row.symbol}${shown}`} deviation={row} readAt={readAt} height={tall} />}</ChartFill>
            </div>
          </Chart>
          {closes && (
            <TablePart>
              <div className="min-w-0">
                <FoldTable
                  caption="The closes against one dollar, by window"
                  columns={DEVIATION_COLUMNS}
                  rows={tables ? rows.flatMap((one) => deviationRows(one, rows.length > 1)) : deviationRows(row, false)}
                  rowId={(one) => one.id}
                />
              </div>
            </TablePart>
          )}
        </div>
      )}
    </Panel>
  );
}
