"use client";

import { useEffect, useState } from "react";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import type { PanelStatus } from "@/components/socle/panel-state";
import type { SourceId } from "@/components/socle/sources";
import { formatUtcClock, formatUtcDay } from "@/lib/formatters/dateFormatting";
import { compactCount, formatCount } from "@/lib/formatters/numberFormatting";
import { HIP4_MARKET_REASON } from "@/services/hip4";
import { StatusLine } from "../../../perpetuals/shared/checkup/StatusLine";
import { priceText } from "../../deployer/labels";
import { CandleChart, CHART_MIN_HEIGHT } from "../CandleChart";
import { useSharedCandles } from "../candles-read";
import { PanelSubject } from "../cells";
import { candleFacts, rangeCandles, type CandleRange } from "../model";

const RANGES: ReadonlyArray<{ value: CandleRange; label: string }> = [
  { value: "24h", label: "24h" },
  { value: "7d", label: "7d" },
  { value: "all", label: "All" },
];
const RANGE_TEXT: Readonly<Record<CandleRange, string>> = { "24h": "the last 24 hours", "7d": "the last 7 days", all: "the last 14 days" };

/** The change of a price in its own units, signed: `+0.077`. */
const changeText = (value: number): string => `${value > 0.0005 ? "+" : value < -0.0005 ? "-" : ""}${Math.abs(value).toFixed(3)}`;
const moment = (at: number): string => `${formatUtcDay(at)} ${formatUtcClock(at)}`;

/** The words that stand where the chart would. */
function Line({ text, retry }: { text: string; retry?: () => void }) {
  return (
    <div role="status" data-history-line className="flex flex-1 flex-col items-center justify-center gap-3 text-center text-[13px] leading-5 text-text-secondary" style={{ minHeight: CHART_MIN_HEIGHT }}>
      <span>{text}</span>
      {retry && (
        <button type="button" onClick={retry} className="focus-ring inline-flex h-7 items-center rounded-control border border-border-strong px-2.5 text-[12px] font-medium text-text-primary hover:bg-surface-2 max-[760px]:h-11">
          Retry
        </button>
      )}
    </div>
  );
}

export interface HistoryPanelProps {
  /** Whose prices they are: the outcome's name, or the first side's. */
  name: string;
  /** For the image: the market's number. */
  number: string;
  isolated: boolean;
  /** Told when the history is switched off: the panel is then one line, and the row beside the book has to give way. */
  onOff?: (off: boolean) => void;
}

/**
 * The hourly trade prices of the chosen outcome over 14 days, with their contracts: what was paid, never a probability.
 * Read when the panel is first shown, again every 2 minutes while it is on screen; the chart of the trade sizes draws the
 * same read (`CandlesProvider`).
 */
export function HistoryPanel({ name, number, isolated, onOff }: HistoryPanelProps) {
  const [boxRef, read] = useSharedCandles("history");
  const [range, setRange] = useState<CandleRange>("7d");
  const [hours, setHours] = useState(1);

  const answer = read.data?.known === true ? read.data.answer : null;
  const block = answer?.candles ?? null;
  const rows = block?.data?.rows ?? null;
  const readAt = block?.readAt ?? null;
  const reasons = block?.reasons ?? [];
  const inRange = rows && readAt !== null ? rangeCandles(rows, range, readAt) : [];
  const facts = candleFacts(inRange);
  const from = readAt !== null && range !== "all" ? Math.floor((readAt - (range === "24h" ? 24 : 7 * 24) * 3_600_000) / 3_600_000 + 1) * 3_600_000 : (inRange[0]?.t ?? 0);
  const to = readAt !== null ? Math.floor(readAt / 3_600_000) * 3_600_000 : (inRange.at(-1)?.t ?? 0);

  const off = reasons.includes(HIP4_MARKET_REASON.candlesOff);
  // Read whole and without one trade in 14 days: one line too, no range would draw anything.
  const bare = !off && rows !== null && block?.status === "ok" && !read.isStale && candleFacts(rows) === null;
  useEffect(() => {
    onOff?.(off || bare);
  }, [off, bare, onOff]);

  if (bare) {
    return (
      <div ref={boxRef}>
        <StatusLine title="Trade price history">{`No trade of ${name} in the last 14 days.`}</StatusLine>
      </div>
    );
  }
  if (off) {
    return <StatusLine title="Trade price history is off">The trade prices are not read for now.</StatusLine>;
  }

  let status: PanelStatus = "ready";
  if (read.isLoading) status = "loading";
  else if (read.error || reasons.includes(HIP4_MARKET_REASON.candlesFailed)) status = rows ? "stale" : "error";
  else if (read.data?.known === false) status = "empty";
  else if (rows && (block?.status === "stale" || read.isStale)) status = "stale";
  else if (rows && block?.status === "partial") status = "partial";
  else if (rows && !facts) status = "empty";
  else if (reasons.includes(HIP4_MARKET_REASON.candlesSettled)) status = "empty";

  const emptyLabel =
    read.data?.known === false
      ? "This market does not list this outcome any more"
      : reasons.includes(HIP4_MARKET_REASON.candlesSettled)
        ? "This outcome has settled: its history is not served"
        : `No trade in ${RANGE_TEXT[range]}`;
  const waiting = !rows && status === "ready";
  const source: readonly SourceId[] = block?.source.length ? block.source : ["hyperliquid"];
  const legend = [
    ...(facts
      ? [
          { label: "Close at or above the open", tone: "up" as const },
          { label: "Close below the open", tone: "down" as const },
          { label: `${moment(facts.from)} to ${moment(facts.to)} UTC` },
          { label: hours === 1 ? "One candle an hour" : `One candle for ${hours} hours` },
        ]
      : []),
    { label: isolated ? "Trade prices of the first side" : "Trade prices of the Yes side" },
  ];

  return (
    // The box the read watches stands between the fold of a phone and its panel: it hides the second title, as the fold does.
    <div ref={boxRef} className="flex min-w-0 flex-col max-[760px]:[&>section>header]:justify-end max-[760px]:[&>section>header]:pt-0 max-[760px]:[&>section>header>h2]:sr-only max-[760px]:[&>section]:bg-transparent">
      <Panel
        id="hip4-market-history"
        title="Trade price history"
        className="flex-1"
        control={<PanelSegment label="Range of the history" options={RANGES} value={range} onChange={setRange} />}
        capture={{ filename: "hip4-market-history", claim: `${number} · hourly trade prices of one outcome, ${RANGE_TEXT[range]}.` }}
        figures={
          facts && (
            <>
              <PanelSubject kind={isolated ? "Side" : "Outcome"} name={name} />
              <Figures>
                <Figure label="Change" value={changeText(facts.change)} tone={facts.change > 0.0005 ? "up" : facts.change < -0.0005 ? "down" : "neutral"} sub="first to last trade" />
                <Figure label="High" size="sm" value={priceText(facts.high)} sub="trade price" />
                <Figure label="Low" size="sm" value={priceText(facts.low)} sub="trade price" />
                <Figure label="Contracts" size="sm" value={compactCount(facts.contracts)} sub={`${formatCount(facts.trades)} ${facts.trades === 1 ? "trade" : "trades"}`} />
              </Figures>
            </>
          )
        }
        legend={<Legend items={legend} />}
        source={source}
        readAt={readAt}
        status={status}
        onRetry={read.refetch}
        emptyLabel={emptyLabel}
        skeleton="block"
        reserveHeight={CHART_MIN_HEIGHT + 90}
      >
        {waiting ? (
          <Line text="The history is being read. It is asked again by itself." retry={() => void read.refetch()} />
        ) : facts ? (
          <CandleChart rows={inRange} from={from} to={to} label={`Trade price history of one outcome, ${RANGE_TEXT[range]}`} onHours={setHours} />
        ) : null}
      </Panel>
    </div>
  );
}
