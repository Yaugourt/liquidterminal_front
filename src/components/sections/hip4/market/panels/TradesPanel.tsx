"use client";

import { useState } from "react";
import { DataTable } from "@/components/socle/DataTable";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { formatReadTime, formatUtcClock, formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatCount, formatUsdExact } from "@/lib/formatters/numberFormatting";
import { cn } from "@/lib/utils";
import { useHip4Fills, type Hip4Fills, type Hip4MarketRef } from "@/services/hip4";
import { CardValue, PhoneCards } from "../../../perpetuals/shared/checkup/PhoneCards";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { StatusLine } from "../../../perpetuals/shared/checkup/StatusLine";
import { useMatchedReadState } from "../../../perpetuals/shared/read";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { Wallet } from "../../../perpetuals/shared/Wallet";
import { fitColumns, type FitColumn } from "../../../hip3/shared/fitColumns";
import { secondsText } from "../../activity/labels";
import { priceText } from "../../deployer/labels";
import { WHOLE_IN_IMAGE } from "../../shared/cells";
import { tradesOf, type Hip4Trade } from "../model";

const pick = (answer: Hip4Fills) => answer.fills;
const EXPECTED = ["hypedexer"] as const;
/** Trades drawn at first, and added by each "Show more". */
const STEP = 12;

/** Whose side a line was on: the outcome and Yes or No in a question, the side's name otherwise. */
export type SideLabel = (outcomeId: number, side: 0 | 1) => string;

const dirClass = (dir: "Buy" | "Sell" | null) => (dir === "Buy" ? "text-up" : dir === "Sell" ? "text-down" : "text-text-secondary");
const takerText = (trade: Hip4Trade) => (trade.taken && trade.line.dir !== null ? trade.line.dir : null);
const when = (at: number) => `${formatUtcDay(at)} ${formatUtcClock(at)}`;

function columnsFor(sideLabel: SideLabel, anyTaker: boolean): Array<FitColumn<Hip4Trade>> {
  const list: Array<FitColumn<Hip4Trade> | false> = [
    { id: "time", header: "Time, UTC", width: "minmax(112px,0.8fr)", need: 112, fold: 0, cell: ({ line }) => <span className="mono text-text-secondary" title={formatReadTime(line.time, "stamp")}>{`${formatUtcDay(line.time)} ${secondsText(line.time)}`}</span> },
    { id: "side", header: "Side", width: "minmax(140px,2fr)", need: 140, fold: 0, cell: ({ line }) => <span className="truncate" title={sideLabel(line.outcomeId, line.outcomeSide)}>{sideLabel(line.outcomeId, line.outcomeSide)}</span> },
    anyTaker && { id: "taker", header: "Taker", width: "minmax(56px,0.5fr)", need: 56, fold: 2, cell: (trade) => <span className={cn("font-medium", dirClass(trade.line.dir))}>{takerText(trade) ?? ""}</span> },
    { id: "price", header: "Price", width: "minmax(56px,0.5fr)", need: 56, fold: 0, numeric: true, cell: ({ line }) => priceText(line.px) },
    { id: "size", header: "Contracts", width: "minmax(80px,0.7fr)", need: 80, fold: 0, numeric: true, cell: ({ line }) => formatCount(line.sz) },
    { id: "amount", header: "Amount, USDC", width: "minmax(104px,0.8fr)", need: 104, fold: 1, numeric: true, cell: ({ line }) => formatUsdExact(line.notionalUsdc, 2) },
    anyTaker && { id: "wallet", header: "Taker's wallet", width: "200px", need: 200, fold: 3, captureHide: true, cell: (trade) => (trade.taken ? <Wallet address={trade.line.user} /> : null) },
  ];
  return list.filter((column): column is FitColumn<Hip4Trade> => column !== false);
}

export interface TradesPanelProps {
  market: Hip4MarketRef;
  sideLabel: SideLabel;
  /** For the image: the market's number. */
  number: string;
}

/**
 * The latest trades of the market, one line each (the two sides of a trade share it), read every 10 s while the panel is
 * mounted. The taker's side and wallet are drawn only when the source says which side took a trade.
 */
export function TradesPanel({ market, sideLabel, number }: TradesPanelProps) {
  const phone = useIsPhone();
  const [shown, setShown] = useState(STEP);
  const result = useHip4Fills(0, market);
  // An answer of another market is never shown under this one.
  const read = useMatchedReadState(result, (answer) => answer.filters.market?.kind === market.kind && answer.filters.market.id === market.id);
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty: (data) => data.rows.length === 0 });
  const data = read.data?.fills.data ?? null;
  const trades = tradesOf(data?.rows ?? []);
  const anyTaker = trades.some((trade) => takerText(trade) !== null);
  const [boxRef, boxWidth] = useMeasuredWidth<HTMLDivElement>();
  const columns = fitColumns(columnsFor(sideLabel, anyTaker), boxWidth);

  const unread = read.data !== null && data === null;
  if (unread || (result.data === null && result.error !== null && !result.isLoading)) {
    return (
      <StatusLine title="Latest trades are not read" action={{ label: "Retry", onClick: result.refetch }}>
        The live feed did not answer. It is asked again by itself.
      </StatusLine>
    );
  }

  const gap = data?.gap ?? null;
  // No trade to list is one line, not a tall empty panel.
  if (data !== null && trades.length === 0 && gap === null) {
    return (
      <StatusLine title="Latest trades">
        {data.since ? `No trade of this market since ${when(data.since)} UTC.` : "No trade of this market received yet."}
      </StatusLine>
    );
  }

  const legend = [
    { label: "One line per trade, its price on the side shown" },
    ...(anyTaker ? [] : trades.length > 0 ? [{ label: "The source does not say which side took a trade" }] : []),
    ...(gap ? [{ label: gap.to === null ? `The live feed is down since ${formatReadTime(gap.from, "clock")}` : `The live feed missed ${formatReadTime(gap.from, "clock")} to ${formatReadTime(gap.to, "clock")}` }] : []),
  ];

  return (
    <Panel
      id="hip4-market-trades"
      title="Latest trades"
      suffix="newest first"
      live
      capture={{ filename: "hip4-market-trades", claim: trades.length === 0 ? undefined : `${number} · latest trades up to ${formatReadTime(trades[0].line.time, "stamp")}.` }}
      legend={<Legend items={legend} />}
      emptyLabel="No trade while the live feed was down"
      skeletonSize={6}
      reserveHeight={260}
      {...state}
    >
      {phone ? (
        <PhoneCards
          rows={trades}
          rowId={(trade) => trade.key}
          title="Latest trades"
          description="The latest trades of the market, one per line."
          card={(trade) => (
            <li className="border-t border-border-subtle px-4 py-3 first:border-t-0">
              <span className="mono block text-[12px] leading-4 text-text-secondary">{`${formatUtcDay(trade.line.time)} ${secondsText(trade.line.time)} UTC`}</span>
              <span className="block break-words text-[14px] leading-5">
                {sideLabel(trade.line.outcomeId, trade.line.outcomeSide)}
                {takerText(trade) !== null && <span className={cn("ml-2 font-medium", dirClass(trade.line.dir))}>{takerText(trade)}</span>}
              </span>
              <div className="mt-1.5 grid grid-cols-3 gap-x-3">
                <CardValue label="Price" value={priceText(trade.line.px)} />
                <CardValue label="Contracts" value={formatCount(trade.line.sz)} />
                <CardValue label="Amount, USDC" value={formatUsdExact(trade.line.notionalUsdc, 2)} />
              </div>
              {trade.taken && (
                <p className="mt-1.5 text-[12px] leading-4">
                  <Wallet address={trade.line.user} />
                </p>
              )}
            </li>
          )}
        />
      ) : (
        <div ref={boxRef} className={WHOLE_IN_IMAGE}>
          <DataTable caption="Latest trades of the market" columns={columns} rows={trades.slice(0, shown)} rowId={(trade) => trade.key} captureRows={10} />
          {trades.length > shown && (
            <div data-capture-hide className="mt-3 flex items-center gap-3 text-[12px] leading-4 text-text-secondary">
              <span aria-live="polite">{`Showing ${formatCount(shown)} of ${formatCount(trades.length)}`}</span>
              <button type="button" onClick={() => setShown((value) => value + STEP)} className="focus-ring ml-auto inline-flex h-7 items-center rounded-control border border-border-strong px-2.5 text-[12px] font-medium text-text-primary hover:bg-surface-2">
                {`Show ${formatCount(Math.min(STEP, trades.length - shown))} more`}
              </button>
            </div>
          )}
        </div>
      )}
    </Panel>
  );
}
