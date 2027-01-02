"use client";

import { useMemo, type ReactNode } from "react";
import { PageSection } from "@/components/common";
import { RankBar } from "@/components/socle/RankBar";
import { ReportChapter, ReportSheet } from "@/components/socle/ReportSheet";
import { formatDuration, formatReadTime } from "@/lib/formatters/dateFormatting";
import { formatCount, formatUsdAxis } from "@/lib/formatters/numberFormatting";
import type { Block, SpotFlowLargeClass, SpotFlowStatusRow, SpotOrderFlow } from "@/services/spot";
import { track, type FitColumn } from "../../../hip3/shared/fitColumns";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { createSourceList, ReportFigure, ReportWaiting } from "../../../perpetuals/shared/report-parts";
import { VOLUME_FLOOR_USD } from "../../shared/figures";
import { pairText, volumeText } from "../../shared/labels";
import { oldestRead } from "../../shared/read-times";
import { noted, ReportMethod, sourceText } from "../../shared/report-parts";
import { FitTable } from "../../shared/report-tables";
import { sortBy } from "../../shared/sort";
import { listeningItems, sideCell } from "../../shared/trade-cells";
import { ofVolumeCell, OrderSide, PairCell, priceReasonText } from "../cells";
import { enoughVolume, latestRows, minuteStamp, pairLeft, RUNNING_SORTS, secondStamp, STATUS_ORDER, STATUS_WORDS, spanOf, shortSpan, windowWords, type LatestRow, type LiveOrder, type PairLine } from "../model";
import { floorText, tradePrice } from "../panels/LargePanel";
import { executedCell } from "../panels/StatusPanel";
import { useLiveOrders, type SpotFlowRead } from "../read";
import { buildSpotOrderFlowReport, REPORT_ROWS, type FlowChapter } from "./model";

const BLOCKS = ["summary", "pairs", "statuses", "orders", "large", "latest"] as const;

const usd = (value: number | null, reason: string) => (value === null ? <NoData reason={reason} /> : volumeText(value));

const RUNNING_COLUMNS: ReadonlyArray<FitColumn<LiveOrder>> = [
  { id: "pair", header: "Pair", width: track(80, true), need: 80, fold: 0, cell: (row) => <PairCell pair={row.pair} /> },
  { id: "side", header: "Side", width: track(32), need: 32, fold: 0, cell: (row) => <OrderSide side={row.side} /> },
  { id: "left", header: "Left, est.", width: track(68), need: 68, fold: 0, numeric: true, cell: (row) => usd(row.leftUsd, priceReasonText(row.priceReason)) },
  { id: "ordered", header: "Ordered", width: track(64), need: 64, fold: 1, numeric: true, cell: (row) => usd(row.orderedUsd, priceReasonText(row.priceReason)) },
  { id: "ends", header: "Ends, UTC", width: track(88), need: 88, fold: 2, numeric: true, cell: (row) => minuteStamp(row.endsAt) },
];

const PAIR_COLUMNS: ReadonlyArray<FitColumn<PairLine>> = [
  { id: "pair", header: "Pair", width: track(80, true), need: 80, fold: 0, cell: (row) => <PairCell pair={row.pair} /> },
  { id: "sell", header: "Sell left, est.", width: track(100), need: 100, fold: 0, numeric: true, cell: (row) => (row.sells === 0 ? <NoData reason="No running sell order on this pair" /> : usd(row.leftSellUsd, priceReasonText(row.priceReason))) },
  { id: "buy", header: "Buy left, est.", width: track(100), need: 100, fold: 0, numeric: true, cell: (row) => (row.buys === 0 ? <NoData reason="No running buy order on this pair" /> : usd(row.leftBuyUsd, priceReasonText(row.priceReason))) },
  { id: "count", header: "Orders", width: track(52), need: 52, fold: 1, numeric: true, cell: (row) => formatCount(row.buys + row.sells) },
];

const VOLUME_COLUMNS: ReadonlyArray<FitColumn<PairLine>> = [
  { id: "pair", header: "Pair", width: track(80, true), need: 80, fold: 0, cell: (row) => <PairCell pair={row.pair} /> },
  { id: "ordered", header: "Ordered", width: track(64), need: 64, fold: 1, numeric: true, cell: (row) => (row.orderedBuyUsd === null || row.orderedSellUsd === null ? <NoData reason={priceReasonText(row.priceReason)} /> : volumeText(row.orderedBuyUsd + row.orderedSellUsd)) },
  { id: "volume", header: "24h volume", width: track(80), need: 80, fold: 2, numeric: true, cell: (row) => usd(row.volume24h, "The 24 hour volume of this pair is not known") },
  { id: "of", header: "Of 24h volume", width: track(92), need: 92, fold: 0, numeric: true, cell: ofVolumeCell },
];

const STATUS_COLUMNS: ReadonlyArray<FitColumn<SpotFlowStatusRow>> = [
  { id: "status", header: "Status", width: track(108, true), need: 108, fold: 0, cell: (row) => STATUS_WORDS[row.status] },
  { id: "orders", header: "Orders", width: track(48), need: 48, fold: 0, numeric: true, cell: (row) => formatCount(row.orders) },
  { id: "executed", header: "Executed", width: track(96), need: 96, fold: 0, numeric: true, cell: executedCell },
  { id: "length", header: "Avg length", width: track(72), need: 72, fold: 2, numeric: true, cell: (row) => formatDuration(row.avgMinutes * 60) },
  { id: "wallets", header: "Wallets", width: track(52), need: 52, fold: 1, numeric: true, cell: (row) => formatCount(row.wallets) },
];

const CLASS_COLUMNS: ReadonlyArray<FitColumn<SpotFlowLargeClass>> = [
  { id: "floor", header: "Size", width: track(56, true), need: 56, fold: 0, cell: (row) => `${floorText(row.floorUsd)}+` },
  { id: "trades", header: "Trades", width: track(48), need: 48, fold: 0, numeric: true, cell: (row) => formatCount(row.trades) },
  { id: "volume", header: "Traded", width: track(64), need: 64, fold: 0, numeric: true, cell: (row) => volumeText(row.volumeUsd) },
  { id: "buys", header: "Taker buys", width: track(80), need: 80, fold: 1, numeric: true, cell: (row) => volumeText(row.takerBuy.usd) },
  { id: "sells", header: "Taker sells", width: track(80), need: 80, fold: 2, numeric: true, cell: (row) => volumeText(row.takerSell.usd) },
];

type TradeLine = Pick<LatestRow, "tid" | "time" | "pair" | "side" | "px" | "valueUsd">;

const TRADE_COLUMNS: ReadonlyArray<FitColumn<TradeLine>> = [
  { id: "time", header: "Time, UTC", width: track(104), need: 104, fold: 0, cell: (row) => <span className="mono">{secondStamp(row.time)}</span> },
  { id: "pair", header: "Pair", width: track(76, true), need: 76, fold: 0, cell: (row) => <PairCell pair={row.pair} /> },
  { id: "side", header: "Side", width: track(32), need: 32, fold: 1, cell: sideCell },
  { id: "size", header: "Size, $", width: track(60), need: 60, fold: 0, numeric: true, cell: (row) => usd(row.valueUsd, "The quote token has no price in dollars") },
  { id: "price", header: "Price", width: track(80), need: 80, fold: 2, numeric: true, cell: tradePrice },
];

interface SpanLine {
  coin: string;
  name: string;
  trades: number;
  span: number | null;
}

const SPAN_COLUMNS: ReadonlyArray<FitColumn<SpanLine>> = [
  { id: "pair", header: "Pair", width: track(88, true), need: 88, fold: 0, cell: (row) => row.name },
  { id: "trades", header: "Trades read", width: track(84), need: 84, fold: 0, numeric: true, cell: (row) => formatCount(row.trades) },
  { id: "span", header: "Covering", width: track(64), need: 64, fold: 0, numeric: true, cell: (row) => (row.span === null ? <NoData reason="Fewer than two trades: no span" /> : shortSpan(row.span)) },
];

/** What the listening missed, as the end of a note. */
const missed = (listening: boolean, holes: ReadonlyArray<{ from: number; to: number | null }>): string => listeningItems(listening, holes).map((item) => `${item.label}.`).join(" ");

/**
 * The Report of the Order flow tab: the same page written on paper, from the answer the screen already holds (no second
 * read), what is left run down to the same instant as the screen. A block not read leaves its chapter unwritten.
 */
export function SpotOrderFlowReport({ read, onRetry }: { read: SpotFlowRead; onRetry: () => void }) {
  const data = read.data as SpotOrderFlow;
  const { at, rows, lines, totals } = useLiveOrders(read);
  const model = useMemo(() => buildSpotOrderFlowReport(data, totals, lines, at ?? data.asOf), [data, totals, lines, at]);
  const readAt = oldestRead(data, BLOCKS);
  if (model.chapters.length === 0 || readAt === null || at === null) return <ReportWaiting failed={false} onRetry={onRetry} loadingText="Nothing to report yet" />;

  const sources = createSourceList();
  const cite = (block: Block<unknown>, what: string) => {
    const text = sourceText(what, block);
    return sources.cite(text, text);
  };
  const counters = { table: 0 };
  const label = () => `Table ${++counters.table}`;
  const ordersSource = "the running spot TWAP orders, priced by the pairs' books";
  const estimated = `Left is estimated at ${formatReadTime(at, "stamp")}.`;

  const figureOne = lines.some((line) => (pairLeft(line) ?? 0) > 0) ? (
    <ReportFigure label="Figure 1" caption="What was left to execute by pair, estimated" note={noted(`The ${formatCount(Math.min(8, lines.length))} pairs with the most left. ${estimated}`, data.orders, [cite(data.orders, ordersSource)])}>
      <RankBar
        caption="What was left to buy and to sell by pair, estimated"
        head={["Pair", "", "To buy", "To sell"]}
        rows={sortBy(lines, pairLeft, "desc")
          .slice(0, 8)
          .map((line) => ({
            id: line.pair.coin,
            label: <PairCell pair={line.pair} />,
            segments: [
              { value: line.leftBuyUsd ?? 0, tone: "native" as const },
              { value: line.leftSellUsd ?? 0, tone: "muted" as const },
            ],
            value: line.buys === 0 ? <NoData reason="No running buy order" /> : usd(line.leftBuyUsd, priceReasonText(line.priceReason)),
            share: line.sells === 0 ? <NoData reason="No running sell order" /> : usd(line.leftSellUsd, priceReasonText(line.priceReason)),
          }))}
      />
    </ReportFigure>
  ) : undefined;

  const draw = (chapter: FlowChapter): { label: string; caption: string; note: ReactNode; figure: ReactNode } | null => {
    switch (chapter.id) {
      case "running": {
        if (!rows) return null;
        const list = sortBy(rows, RUNNING_SORTS.left.value, "desc").slice(0, REPORT_ROWS);
        return {
          label: label(),
          caption: `The ${formatCount(list.length)} running orders with the most left`,
          note: noted(estimated, data.orders, [cite(data.orders, ordersSource)]),
          figure: <FitTable caption="The running orders with the most left" columns={RUNNING_COLUMNS} rows={list} rowId={(row) => String(row.twapId)} />,
        };
      }
      case "pairs":
        return {
          label: label(),
          caption: "Left to execute on each pair",
          note: noted(estimated, data.pairs, [cite(data.pairs, ordersSource)]),
          figure: <FitTable caption="Left to sell and to buy by pair" columns={PAIR_COLUMNS} rows={lines} rowId={(row) => row.pair.coin} />,
        };
      case "volume": {
        // The pairs under the floor close the table: the ratio of a pair that hardly trades says little.
        const ranked = sortBy(lines, (row) => row.ofVolume, "desc");
        const list = [...ranked.filter(enoughVolume), ...ranked.filter((row) => !enoughVolume(row))];
        return {
          label: label(),
          caption: "The orders against the 24 hour volume of their pair",
          note: noted(`Both sides of the running orders, at the price of the read, over what the pair traded in 24 hours. Pairs under ${formatUsdAxis(VOLUME_FLOOR_USD)} of 24 hour volume are listed last: a few trades make their ratio.`, data.pairs, [cite(data.pairs, "the running orders and the 24 hour volume of each pair")]),
          figure: <FitTable caption="Ordered against the 24 hour volume by pair" columns={VOLUME_COLUMNS} rows={list} rowId={(row) => row.pair.coin} />,
        };
      }
      case "statuses": {
        const s = data.statuses.data;
        if (!s) return null;
        const list = [...s.total.rows].sort((a, b) => STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status));
        const errors = s.total.errorReasons.map((entry) => `${entry.reason === null ? "no reason given" : `“${entry.reason}”`} (${formatCount(entry.orders)})`).join(", ");
        return {
          label: label(),
          caption: `The TWAP orders started in the last ${windowWords(s.window)}, by status`,
          note: noted(errors ? `In error: ${errors}.` : "", data.statuses, [cite(data.statuses, "the TWAP orders started in the window")]),
          figure: <FitTable caption="Orders by status" columns={STATUS_COLUMNS} rows={list} rowId={(row) => row.status} />,
        };
      }
      case "large": {
        const l = data.large.data;
        if (!l) return null;
        const newest = (l.classes[0]?.newest ?? []).slice(0, REPORT_ROWS);
        return {
          label: label(),
          caption: newest.length > 1 ? `Large trades by size, and the ${formatCount(newest.length)} newest` : newest.length === 1 ? "Large trades by size, and the newest" : "Large trades by size",
          note: noted(`${l.coverage.complete ? "The last 24 hours." : `Trades seen since ${formatReadTime(l.coverage.seenFrom, "stamp")}.`} ${missed(l.coverage.listening, l.coverage.holes)}`.trim(), data.large, [cite(data.large, "the spot fills of the last 24 hours")]),
          figure: (
            <div className="flex flex-col gap-4">
              <FitTable caption="Large trades by size class" columns={CLASS_COLUMNS} rows={l.classes} rowId={(row) => String(row.floorUsd)} />
              {newest.length > 0 && <FitTable caption="The newest large trades" columns={TRADE_COLUMNS} rows={newest} rowId={(row) => String(row.tid)} />}
            </div>
          ),
        };
      }
      case "latest": {
        const latest = data.latest.data;
        if (!latest) return null;
        const list = latestRows(latest).slice(0, REPORT_ROWS);
        const spans: SpanLine[] = latest.pairs.map(({ pair, trades }) => ({ coin: pair.coin, name: pairText(pair), trades: trades.length, span: spanOf(trades) }));
        return {
          label: label(),
          caption: `The ${formatCount(list.length)} newest of these trades, and what each pair covers`,
          note: noted(`Listened since ${formatReadTime(latest.since, "stamp")}. ${missed(latest.listening, latest.holes)}`.trim(), data.latest, [cite(data.latest, "the latest spot fills")]),
          figure: (
            <div className="flex flex-col gap-4">
              {list.length > 0 ? <FitTable caption="The newest trades" columns={TRADE_COLUMNS} rows={list} rowId={(row) => `${row.pair.coin}-${row.tid}`} /> : <p className="py-2 text-[13px] text-text-secondary">No trade is listed.</p>}
              <FitTable caption="What the latest trades of each pair cover" columns={SPAN_COLUMNS} rows={spans} rowId={(row) => row.coin} />
            </div>
          ),
        };
      }
    }
  };

  const drawn = model.chapters.map((chapter) => ({ chapter, figure: draw(chapter) })).filter((entry) => entry.figure !== null);

  return (
    <PageSection className="space-y-0">
      <div data-estimate-at={at}>
        <ReportSheet kicker="Spot · Order flow" title={model.title} deck={model.deck} readAt={new Date(readAt)} findings={drawn.map(({ chapter }) => ({ id: `report-${chapter.id}`, text: chapter.title }))} figure={figureOne} sources={sources.list()}>
          {drawn.map(({ chapter, figure }, index) => (
            <div key={chapter.id}>
              {chapter.part && chapter.part !== drawn[index - 1]?.chapter.part && <h2 className="mt-12 text-[13px] font-semibold uppercase leading-5 tracking-[0.06em] text-text-tertiary">{chapter.part}</h2>}
              <ReportChapter id={`report-${chapter.id}`} n={index + 1} subject={chapter.subject} title={chapter.title} figure={figure ? <ReportFigure label={figure.label} caption={figure.caption} note={figure.note}>{figure.figure}</ReportFigure> : undefined}>
                <p>{chapter.text}</p>
              </ReportChapter>
            </div>
          ))}
          <ReportMethod paragraphs={model.method} />
        </ReportSheet>
      </div>
    </PageSection>
  );
}
