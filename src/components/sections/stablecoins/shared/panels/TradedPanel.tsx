"use client";

import { useState } from "react";
import { Bars } from "@/components/socle/charts/Bars";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { ChartFill } from "@/components/socle/PanelView";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatUsdAxis } from "@/lib/formatters/numberFormatting";
import type { Deviation, HistoryRange, SupplySymbol } from "@/services/stable";
import { ReportFigure } from "../../../perpetuals/shared/report-parts";
import { Fig, Figs, ReadNotes } from "../bits";
import { tradedDays, type TradedDay } from "../charts-model";
import { countText, dayText, dayYearText, plural, RANGE_OPTIONS, RANGE_WORDS, symbolOptions, usdText } from "../format";
import { Key } from "../ink";
import type { PanelOf } from "../panel";
import { wholeDays } from "../traded-model";

const HEIGHT = 220;

/** One bar per UTC day: the dollars of the pair. A day the window holds only in part is hatched. */
export function TradedDaysChart({ days, symbol, height = HEIGHT }: { days: readonly TradedDay[]; symbol: string; height?: number }) {
  return (
    <Bars
      bars={days.map((day) => ({ key: `${day.at}`, value: day.usd, partial: day.partial }))}
      label={`Dollars of ${symbol} traded against USDC, day by day`}
      axisText={(value) => formatUsdAxis(value)}
      slotText={(index) => dayText(days[index].at)}
      tip={(index) => (
        <>
          <TipTitle>{`${dayYearText(days[index].at)}${days[index].partial ? ", a part of the day" : ""}`}</TipTitle>
          <TipLine>
            <TipFigure label="Traded" value={usdText(days[index].usd)} />
            <TipFigure label="Trades" value={countText(days[index].trades)} />
          </TipLine>
        </>
      )}
      from="end"
      height={height}
    />
  );
}

/** The same drawing beside a chapter of a Report. */
export function TradedFigure({ deviation, label, source }: { deviation: Deviation; label: string; source: string }) {
  const days = tradedDays(deviation);
  const { count, busiest, median } = wholeDays(days);
  const facts = busiest ? `Median of ${plural(count, "whole day")} ${usdText(median)}, the busiest ${usdText(busiest.usd)} on ${dayYearText(busiest.at)}. ` : "";
  return (
    <ReportFigure label={label} caption={`${deviation.symbol} traded against USDC by day, ${RANGE_WORDS[deviation.series.range]}`} note={`${facts}The first and the last day can hold only a part of the day. ${source}`}>
      <TradedDaysChart days={days} symbol={deviation.symbol} height={170} />
    </ReportFigure>
  );
}

interface TradedPanelProps extends PanelOf<{ rows: readonly Deviation[] }> {
  id: string;
  range: HistoryRange;
  onRange: (range: HistoryRange) => void;
}

/** The dollars traded per day over the window of the deviation chart: the same candles, added up by UTC day. */
export function TradedPanel({ block, state, id, range, onRange }: TradedPanelProps) {
  const [picked, setPicked] = useState<SupplySymbol | null>(null);
  const rows = block?.data?.rows ?? [];
  const row = rows.find((one) => one.symbol === picked) ?? rows[0] ?? null;
  const days = row ? tradedDays(row) : [];
  const shown = row?.series.range ?? range;
  const { count, busiest, median } = wholeDays(days);
  return (
    <Panel
      id={id}
      title="How much trades each day?"
      suffix={row ? `${row.symbol} against USDC, ${RANGE_WORDS[shown]}` : undefined}
      {...state}
      status={row && days.length === 0 ? "empty" : state.status}
      emptyLabel="No candle read for this window"
      control={
        <>
          {rows.length > 1 && row && <PanelSegment label="Stablecoin" options={symbolOptions(rows.map((one) => one.symbol))} value={row.symbol} onChange={setPicked} />}
          <PanelSegment label="Window" options={RANGE_OPTIONS} value={range} onChange={onRange} />
        </>
      }
      controlWraps
      reserveHeight={300}
      figures={
        busiest && (
          <Figs>
            <Fig lead label="Median day" value={usdText(median)} sub={`of ${plural(count, "whole day")}`} />
            <Fig label="Busiest day" value={usdText(busiest.usd)} sub={dayYearText(busiest.at)} />
          </Figs>
        )
      }
      legend={
        row &&
        days.length > 0 && (
          <>
            <Key ink="blue">Dollars traded, one bar a UTC day</Key>
            {days.some((day) => day.partial) && <Key ink="dim" fill="gap">A part of the day only: the first or the last of the window</Key>}
            <Key>Volume is not depth: a busy day does not say what an order costs</Key>
            <ReadNotes block={block} />
          </>
        )
      }
    >
      {row && days.length > 0 && (
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <ChartFill height={HEIGHT}>{(height) => <TradedDaysChart key={`${row.symbol}${shown}`} days={days} symbol={row.symbol} height={height} />}</ChartFill>
        </div>
      )}
    </Panel>
  );
}
