"use client";

import { useState } from "react";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { ChartFill } from "@/components/socle/PanelView";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { useIsPhone } from "@/components/socle/PhoneFold";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import type { PanelStatus } from "@/components/socle/panel-state";
import { Bars } from "@/components/socle/charts/Bars";
import { formatUtcClock, formatUtcDay } from "@/lib/formatters/dateFormatting";
import { compactCount, formatCount } from "@/lib/formatters/numberFormatting";
import { HIP4_MARKET_REASON } from "@/services/hip4";
import { useSharedCandles } from "../candles-read";
import { PanelSubject } from "../cells";
import { MIN_TRADED_HOURS, sizeFacts, sizeHours, type SizeHour } from "../charts-model";
import { rangeCandles, type CandleRange } from "../model";

const HOUR_MS = 3_600_000;

const RANGES: ReadonlyArray<{ value: CandleRange; label: string }> = [
  { value: "24h", label: "24h" },
  { value: "7d", label: "7d" },
  { value: "all", label: "All" },
];
const RANGE_TEXT: Readonly<Record<CandleRange, string>> = { "24h": "the last 24 hours", "7d": "the last 7 days", all: "the last 14 days" };

const sizeText = (value: number): string => (value === 0 ? "0" : value < 10 ? value.toFixed(1) : compactCount(value));
const moment = (at: number): string => `${formatUtcDay(at)} ${formatUtcClock(at)}`;
const tradesText = (count: number): string => `${formatCount(count)} ${count === 1 ? "trade" : "trades"}`;

function hourTip(hour: SizeHour, open: boolean) {
  return (
    <>
      <TipTitle>{`${moment(hour.t)} UTC, one hour`}</TipTitle>
      {hour.value === null ? (
        <TipLine>No trade in this hour</TipLine>
      ) : (
        <>
          <TipLine>
            <TipFigure label="Contracts per trade" value={sizeText(hour.value)} />
          </TipLine>
          <TipLine>
            <TipFigure label="Contracts" value={compactCount(hour.contracts)} />
            <TipFigure label="Trades" value={formatCount(hour.trades)} />
          </TipLine>
        </>
      )}
      {open && <TipLine>The hour of the read, still open</TipLine>}
    </>
  );
}

export interface TradeSizePanelProps {
  /** Whose trades they are: the outcome's name, or the first side's. */
  name: string;
  /** For the image: the market's number. */
  number: string;
  isolated: boolean;
}

/**
 * The contracts of each hour over its number of trades: a high bar is a few large orders, a low one many small ones. It
 * draws the read of the price history, so it asks for nothing of its own.
 */
export function TradeSizePanel({ name, number, isolated }: TradeSizePanelProps) {
  const [boxRef, read] = useSharedCandles("sizes");
  const [range, setRange] = useState<CandleRange>("7d");
  const phone = useIsPhone();

  const block = read.data?.known === true ? read.data.answer.candles : null;
  const rows = block?.data?.rows ?? null;
  const readAt = block?.readAt ?? null;
  const reasons = block?.reasons ?? [];
  // The window of the price history: whole hours up to the hour of the read.
  const to = readAt !== null ? Math.floor(readAt / HOUR_MS) * HOUR_MS : 0;
  const first = rows && readAt !== null ? (rangeCandles(rows, range, readAt)[0]?.t ?? null) : null;
  const from = readAt === null ? 0 : range === "all" ? (first ?? to) : to - ((range === "24h" ? 24 : 7 * 24) - 1) * HOUR_MS;
  const hours = rows && readAt !== null ? sizeHours(rows, from, to) : [];
  const facts = sizeFacts(hours);
  const enough = facts.traded >= MIN_TRADED_HOURS;

  let status: PanelStatus = "ready";
  if (read.isLoading) status = "loading";
  else if (read.error || reasons.includes(HIP4_MARKET_REASON.candlesFailed)) status = rows ? "stale" : "error";
  else if (read.data?.known === false) status = "empty";
  else if (rows && (block?.status === "stale" || read.isStale)) status = "stale";
  else if (rows && block?.status === "partial") status = "partial";
  else if (!rows || !enough) status = "empty";
  if (rows && !enough && status !== "loading") status = "empty";

  const emptyLabel =
    read.data?.known === false
      ? "This market does not list this outcome any more"
      : reasons.includes(HIP4_MARKET_REASON.candlesSettled)
        ? "This outcome has settled: its history is not served"
        : rows
          ? `Under ${MIN_TRADED_HOURS} hours with a trade in ${RANGE_TEXT[range]}`
          : "The trades are not read yet";

  return (
    // The box the read watches stands between the fold of a phone and its panel: it hides the second title, as the fold does.
    <div ref={boxRef} className="flex min-w-0 flex-col max-[760px]:[&>section>header]:justify-end max-[760px]:[&>section>header]:pt-0 max-[760px]:[&>section>header>h2]:sr-only max-[760px]:[&>section]:bg-transparent">
      <Panel
        id="hip4-market-trade-size"
        title="Contracts per trade"
        suffix="by hour"
        className="flex-1"
        control={<PanelSegment label="Range of the trade sizes" options={RANGES} value={range} onChange={setRange} />}
        capture={{ filename: "hip4-market-contracts-per-trade", claim: `${number} · contracts per trade of one outcome, hour by hour, ${RANGE_TEXT[range]}.` }}
        figures={
          enough &&
          facts.overall !== null &&
          facts.largest?.value != null && (
            <>
              <PanelSubject kind={isolated ? "Side" : "Outcome"} name={name} />
              <Figures>
                <Figure label="Per trade" value={sizeText(facts.overall)} sub={`contracts, ${tradesText(facts.trades)}`} />
                <Figure label="Largest hour" size="sm" value={sizeText(facts.largest.value)} sub={`${moment(facts.largest.t)} UTC, ${tradesText(facts.largest.trades)}`} />
                <Figure label="Hours traded" size="sm" value={formatCount(facts.traded)} sub={`of ${formatCount(hours.length)}`} />
              </Figures>
            </>
          )
        }
        legend={
          <Legend>
            <span>{`Contracts of the hour over its trades, ${isolated ? "the first side" : "the Yes side"}`}</span>
            <span>An hour with no trade has no bar</span>
            <span>The last bar is the hour of the read, still open</span>
          </Legend>
        }
        source={block?.source.length ? block.source : ["hyperliquid"]}
        readAt={readAt}
        status={status}
        onRetry={read.refetch}
        emptyLabel={emptyLabel}
        skeleton="block"
        reserveHeight={260}
      >
        {enough && (
          <ChartFill height={200}>
            {(height) => (
              <Bars
                label={`Contracts per trade by hour, ${RANGE_TEXT[range]}`}
                from="end"
                height={height}
                // An hour with no trade has no bar: it was read, so it is not hatched as a slot with no reading would be.
                bars={hours.map((hour) => ({ key: String(hour.t), value: hour.value ?? 0 }))}
                axisText={sizeText}
                slotText={(index) => {
                  const at = hours[index]?.t ?? 0;
                  return range === "24h" ? formatUtcClock(at) : formatUtcDay(at);
                }}
                minEvery={range === "24h" ? 1 : !phone ? 24 : range === "all" ? 96 : 48}
                tip={(index) => (hours[index] ? hourTip(hours[index], index === hours.length - 1) : null)}
              />
            )}
          </ChartFill>
        )}
      </Panel>
    </div>
  );
}
