"use client";

import { useState, type ReactNode } from "react";
import type { DoorTarget } from "@/components/socle/DoorLink";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import type { Deviation, HistoryRange, SupplySymbol } from "@/services/stable";
import { Fig, Figs, QuietButton, ReadNotes, Val } from "../bits";
import { DeviationChart } from "../DeviationChart";
import { countText, gapText, plural, pointText, RANGE_OPTIONS, sizeText, symbolOptions, usdText } from "../format";
import { Key } from "../ink";
import type { PanelOf } from "../panel";

interface DeviationPanelProps extends PanelOf<{ rows: readonly Deviation[] }> {
  id: string;
  range: HistoryRange;
  onRange: (range: HistoryRange) => void;
  door?: DoorTarget;
  height?: number;
  legend?: ReactNode;
}

/** The closes of a pair against one dollar: its worst counted close, how many are beyond 0.2 % and how many do not count. */
export function DeviationPanel({ block, state, id, range, onRange, door, height, legend }: DeviationPanelProps) {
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
  return (
    <Panel
      id={id}
      title="Deviation from $1"
      suffix={row ? `${row.symbol}, ${step === "hour" ? "hourly" : "daily"} closes` : undefined}
      {...state}
      status={row && !figures ? "empty" : state.status}
      emptyLabel="No candle read for this window"
      control={
        <>
          {rows.length > 1 && row && <PanelSegment label="Stablecoin" options={symbolOptions(rows.map((one) => one.symbol))} value={row.symbol} onChange={setPicked} />}
          <PanelSegment label="Window" options={RANGE_OPTIONS} value={range} onChange={onRange} />
        </>
      }
      controlWraps
      reserveHeight={260}
      figures={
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
            <Key ink="white">{`Close of the ${step}`}</Key>
            <Key ink="dim" fill="gap">{`Not counted: under ${row.countedFrom.trades} trades or ${sizeText(row.countedFrom.usd)}`}</Key>
            {other && <Key>{`Largest of any ${step}: ${gapText(other.gapBp)}, ${usdText(other.usd)} in ${plural(other.trades, "trade")}`}</Key>}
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
        <div className={waiting ? "opacity-50" : undefined}>
          <DeviationChart key={`${row.symbol}${shown}`} deviation={row} readAt={readAt} height={height} />
        </div>
      )}
    </Panel>
  );
}
