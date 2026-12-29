"use client";

import { useMemo, type ReactNode } from "react";
import { PageSection } from "@/components/common";
import type { DataTableColumn } from "@/components/socle/DataTable";
import { ReportChapter, ReportSheet } from "@/components/socle/ReportSheet";
import { formatCount, formatFunding, formatFundingYearPercent, formatMarketPrice, formatPct, formatShare, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import {
  usePerpsFundingHistory,
  usePerpsLiquidityMarket,
  usePerpsMarketLiquidations,
  usePerpsOiMarketHistory,
  usePerpsPositioningMarket,
  usePerpsPriceHistory,
  type Block,
  type PerpsMarket,
  type PerpsPositioningMarket,
} from "@/services/perps";
import { formatUtcClock, formatUtcDay } from "@/lib/formatters/dateFormatting";
import { NoData } from "../../shared/checkup/NoData";
import { hourText, marketText } from "../../shared/labels";
import { feedLabel } from "../../shared/liquidation-feed";
import { createSourceList, readNote, ReportFigure, ReportTable, ReportWaiting } from "../../shared/report-parts";
import { costCell, depthCell, spreadCell } from "../../liquidity/cells";
import { bpText, COST_SIZES } from "../../liquidity/model";
import { fillClass, largeFigures, DEFAULT_FLOOR, floorWords } from "../../order-flow/model";
import {
  changeOver,
  closedFacts,
  eventWords,
  firstReason,
  fundingYearValues,
  longsPaid,
  MIN_HOURS_TO_DRAW,
  ribbonFacts,
  seriesFigures,
  traderFacts,
  twapFacts,
  type SeriesFigures,
} from "../model";
import { categoryLabel } from "../../shared/labels";

/** The history the Report reads for each line: seven days, the middle window of the screen. */
const REPORT_HOURS = 168;
const REPORT_FUNDING_DAYS = 7;

interface Fact {
  id: string;
  label: string;
  value: ReactNode;
}

const FACT_COLUMNS: DataTableColumn<Fact>[] = [
  { id: "label", header: "Figure", width: "minmax(160px,1fr)", cell: (fact) => fact.label },
  { id: "value", header: "Value", width: "minmax(120px,auto)", numeric: true, cell: (fact) => fact.value },
];

/** A figure that may be missing: the value, or the dash with the reason. */
const orDash = (value: string | null, reason: string): ReactNode => (value === null || value === "" ? <NoData reason={reason} /> : value);

const blockRead = (block: Block<unknown> | null | undefined) => (block && block.status !== "unavailable" ? block.readAt : null);

interface Chapter {
  id: string;
  subject: string;
  title: string;
  text: string;
  caption: string;
  facts: Fact[];
  /** The numbered source of the table's note. */
  note: ReactNode;
}

/** The two figures of a history a Report line reads (last and range), or null when the history is too short to say anything. */
const historyFacts = (id: string, label: string, figures: SeriesFigures | null, text: (value: number | null) => string): Fact[] =>
  figures === null || figures.present < MIN_HOURS_TO_DRAW
    ? []
    : [
        { id: `${id}-last`, label: `${label}, last hour`, value: text(figures.last?.value ?? null) },
        { id: `${id}-range`, label: `${label}, lowest to highest`, value: `${text(figures.lowest?.value ?? null)} to ${text(figures.highest?.value ?? null)}` },
      ];

/**
 * The Report of one market: the same page written on paper, from the live answer the screen holds plus one read of each
 * history (seven days), of the cost of trading, of the liquidations of the day and, for a native market, of the top
 * traders. A part that was not read leaves its chapter unwritten; the title is the market's price and move.
 */
export function MarketReport({ market, answer, onRetry }: { market: string; answer: PerpsMarket; onRetry: () => void }) {
  return market.includes(":") ? <ReportBody market={market} answer={answer} traders={null} onRetry={onRetry} /> : <NativeReport market={market} answer={answer} onRetry={onRetry} />;
}

/** A native market also reads the top traders; a HIP-3 market never asks (the cohort covers no HIP-3 market). */
function NativeReport({ market, answer, onRetry }: { market: string; answer: PerpsMarket; onRetry: () => void }) {
  const { data } = usePerpsPositioningMarket(market);
  return <ReportBody market={market} answer={answer} traders={data?.market.toLowerCase() === market.toLowerCase() ? data : null} onRetry={onRetry} />;
}

function ReportBody({ market, answer, traders, onRetry }: { market: string; answer: PerpsMarket; traders: PerpsPositioningMarket | null; onRetry: () => void }) {
  const price = usePerpsPriceHistory(market, REPORT_HOURS);
  const funding = usePerpsFundingHistory(market, REPORT_FUNDING_DAYS);
  const oi = usePerpsOiMarketHistory(market, REPORT_HOURS);
  const cost = usePerpsLiquidityMarket(market);
  const liquidations = usePerpsMarketLiquidations(market, "24h");

  const rowData = answer.row.data;
  const facts = useMemo(() => (rowData ? ribbonFacts(rowData) : null), [rowData]);
  const priceSeries = price.data?.market.toLowerCase() === market.toLowerCase() ? price.data.series.data : null;
  const fundingSeries = funding.data?.market.toLowerCase() === market.toLowerCase() ? funding.data.series.data : null;
  const oiSeries = oi.data?.market?.toLowerCase() === market.toLowerCase() ? oi.data.series.data : null;
  const priceFigures = useMemo(() => (priceSeries ? seriesFigures(priceSeries.times, priceSeries.markPx) : null), [priceSeries]);
  const fundingFigures = useMemo(() => (fundingSeries ? seriesFigures(fundingSeries.times, fundingYearValues(fundingSeries)) : null), [fundingSeries]);
  const oiFigures = useMemo(() => (oiSeries ? seriesFigures(oiSeries.times, oiSeries.oiUsd) : null), [oiSeries]);
  if (!facts || !rowData) return <ReportWaiting failed onRetry={onRetry} />;

  const name = marketText(market);
  const sources = createSourceList();
  const hl = (block: Block<unknown>) => sources.cite("hl", `Hyperliquid, market data${readNote(blockRead(block))}.`);
  const own = (key: string, what: string, readAt: number | null | undefined) => sources.cite(key, `Liquid Terminal, ${what}${readNote(readAt)}.`);
  const dexed = (key: string, what: string, block: Block<unknown>) => sources.cite(key, `HypeDexer, ${what}${readNote(blockRead(block))}.`);

  const chapters: Chapter[] = [];
  const change = facts.change24h;
  const move = formatPct(change, { signed: true, decimals: 2 });

  chapters.push({
    id: "now",
    subject: "Now",
    title: `${name} trades at ${formatMarketPrice(facts.price)}`,
    text: `The mark price is ${formatMarketPrice(facts.price)}, ${move} in 24 hours${facts.volumeUsd === null ? "" : `, with ${formatUsdFigure(facts.volumeUsd)} traded`}${facts.oiUsd === null ? "" : ` and ${formatUsdFigure(facts.oiUsd)} of open interest`}. ${facts.fundingYr === null ? "" : `Funding is ${formatFundingYearPercent(facts.fundingYr)} a year${facts.payer === null ? "" : `, paid by ${facts.payer}`}.`}`.trim(),
    caption: "The market now",
    note: `Source ${hl(answer.row)}. The mark and oracle gap is in basis points of the oracle.`,
    facts: [
      { id: "mark", label: "Mark price", value: orDash(facts.price === null ? null : formatMarketPrice(facts.price), "No mark price") },
      { id: "chg", label: "Change in 24 hours", value: orDash(change === null ? null : move, "No price 24 hours ago") },
      { id: "vol", label: `Volume in 24 hours${facts.volumeRank ? `, rank ${formatCount(facts.volumeRank.rank)} of ${formatCount(facts.volumeRank.of)}` : ""}`, value: orDash(facts.volumeUsd === null ? null : formatUsdFigure(facts.volumeUsd), "No volume") },
      { id: "oi", label: `Open interest${facts.oiRank ? `, rank ${formatCount(facts.oiRank.rank)} of ${formatCount(facts.oiRank.of)}` : ""}`, value: orDash(facts.oiUsd === null ? null : formatUsdFigure(facts.oiUsd), "No open interest") },
      ...(facts.cap ? [{ id: "cap", label: "Open interest cap", value: `${formatUsdFigure(facts.cap.capUsd)}${facts.cap.atCap ? ", at cap" : facts.cap.usedPct === null ? "" : `, ${formatShare(facts.cap.usedPct, 100)} used`}` }] : []),
      { id: "fund", label: "Funding a year", value: orDash(facts.fundingYr === null ? null : formatFundingYearPercent(facts.fundingYr), "No funding rate") },
      { id: "fundh", label: "Funding an hour", value: orDash(facts.fundingHourly === null ? null : formatFunding(facts.fundingHourly), "No funding rate") },
      { id: "vs", label: "Mark vs oracle, bp", value: orDash(facts.markVsOracleBp === null ? null : bpText(facts.markVsOracleBp), "No oracle price") },
      { id: "lev", label: `Maximum leverage${facts.category ? `, ${categoryLabel(facts.category)}` : ""}`, value: orDash(facts.maxLeverage === null ? null : `${formatCount(facts.maxLeverage)}x`, "No leverage reported") },
    ],
  });

  const history: Fact[] = [
    ...historyFacts("price", "Mark price", priceFigures, (value) => formatMarketPrice(value)),
    ...(priceFigures && priceFigures.present >= MIN_HOURS_TO_DRAW && changeOver(priceFigures) !== null ? [{ id: "price-chg", label: "Mark price, change over 7 days", value: formatPct(changeOver(priceFigures), { signed: true, decimals: 2 }) }] : []),
    ...historyFacts("funding", "Funding a year", fundingFigures, (value) => formatFundingYearPercent(value)),
    ...(fundingSeries && fundingFigures && fundingFigures.present >= MIN_HOURS_TO_DRAW ? [{ id: "funding-paid", label: "Hours longs paid", value: formatShare(longsPaid(fundingSeries).hours, longsPaid(fundingSeries).of) }] : []),
    ...historyFacts("oi", "Open interest", oiFigures, (value) => formatUsdFigure(value)),
  ];
  if (history.length > 0) {
    const moves = [
      priceFigures && changeOver(priceFigures) !== null ? `the mark price moved ${formatPct(changeOver(priceFigures), { signed: true, decimals: 2 })}` : null,
      fundingFigures?.mean != null ? `funding averaged ${formatFundingYearPercent(fundingFigures.mean)} a year` : null,
    ].filter((part): part is string => part !== null);
    const historyText = moves.length > 0 ? `Over the last seven days ${moves.join(" and ")}.` : `${name} was recorded hour by hour over the last seven days.`;
    const last = priceFigures?.last ?? fundingFigures?.last ?? oiFigures?.last ?? null;
    chapters.push({
      id: "history",
      subject: "History",
      title: "Seven days, hour by hour",
      text: historyText,
      caption: `${name} over 7 days`,
      note: `The last hour is ${last ? hourText(last.time) : "not known"}. A hole in the series is skipped, never read as zero. Sources ${own("price", "hourly mark prices stored by the service", price.data?.series.readAt)}${fundingSeries ? `, ${own("funding", "hourly funding rates", funding.data?.series.readAt)}` : ""}${oiSeries ? `, ${own("oi", "hourly open interest", oi.data?.series.readAt)}` : ""}.`,
      facts: history,
    });
  }

  const costRow = cost.data?.market.toLowerCase() === market.toLowerCase() ? cost.data : null;
  const book = costRow?.row.data ?? null;
  if (book && costRow) {
    const entry = { id: book.row.id, name: book.row.name, dex: book.row.dex, row: book.row, cost: costRow.cost.data?.row ?? null };
    const costWhy = firstReason(costRow.cost.reasons);
    const hundredK = entry.cost?.costBps?.usd100k ?? null;
    chapters.push({
      id: "cost",
      subject: "Cost to trade",
      title: book.row.spreadBp === null ? "The book has no usable spread" : `A spread of ${bpText(book.row.spreadBp)} bp`,
      text: `${book.row.spreadBp === null ? "The order book gave no spread." : `The spread is ${bpText(book.row.spreadBp)} basis points of the mid.`} ${hundredK === null ? "The cost of an order is not read for this market." : `A market order of $100K costs ${bpText(hundredK)} basis points.`}`,
      caption: "Spread, depth and cost now",
      note: `Depth is both sides together, a lower bound where a book is aggregated. Cost is the mean of a buy and a sell. Sources ${sources.cite("books", `Hyperliquid, order book of the market${readNote(book.row.readAt)}.`)}${entry.cost ? `, ${dexed("cost", "cost of a market order", costRow.cost)}` : ""}.`,
      facts: [
        { id: "spread", label: "Spread, bp", value: spreadCell(entry) },
        ...book.bandsBp.map((band) => ({ id: `d${band}`, label: `Depth within ${band} bp`, value: depthCell(entry, band) })),
        ...COST_SIZES.map((size) => ({ id: size.value, label: `Cost of ${size.label}, bp`, value: entry.cost ? costCell(entry, size.value) : <NoData reason={costWhy} /> })),
      ],
    });
  }

  const totals = liquidations.data?.totals.data ?? null;
  const sides = liquidations.data?.sides.data ?? null;
  if (liquidations.data && liquidations.data.market.toLowerCase() === market.toLowerCase() && totals) {
    // A late feed holds nothing after its last event: no liquidation in the window is then not a fact.
    const late = feedLabel(liquidations.data.totals.reasons, liquidations.data.lastEventAt);
    const none = late ? { title: "Liquidations of the last 24 hours are not known", text: "" } : { title: "Nothing was liquidated in 24 hours", text: `No liquidation of ${name} was recorded in the last 24 hours.` };
    const unknown = late && totals.events === 0 ? <NoData reason={late} /> : null;
    chapters.push({
      id: "liquidations",
      subject: "Liquidations",
      title: totals.events === 0 ? none.title : `${formatUsdFigure(totals.volumeUsd)} liquidated in 24 hours`,
      text: `${late ? `${late}: nothing recorded after it is counted. ` : ""}${totals.events === 0 ? none.text : `${formatCount(totals.events)} liquidations of ${name} added up to ${formatUsdFigure(totals.volumeUsd)} in the last 24 hours${totals.largestUsd === null ? "" : `, the largest ${formatUsdFigure(totals.largestUsd)}`}.`}`.trim(),
      caption: "Liquidations in 24 hours",
      note: `Longs liquidated are forced sales, shorts liquidated forced purchases. Source ${dexed("liq", "liquidations", liquidations.data.totals)}.`,
      facts: [
        { id: "events", label: "Events", value: unknown ?? formatCount(totals.events) },
        { id: "volume", label: "Liquidated", value: unknown ?? formatUsdFigure(totals.volumeUsd) },
        { id: "long", label: "Longs liquidated", value: unknown ?? (sides ? `${formatUsdFigure(sides.long.volumeUsd)}, ${formatCount(sides.long.count)} events` : <NoData reason="The split by side was not read" />) },
        { id: "short", label: "Shorts liquidated", value: unknown ?? (sides ? `${formatUsdFigure(sides.short.volumeUsd)}, ${formatCount(sides.short.count)} events` : <NoData reason="The split by side was not read" />) },
        { id: "largest", label: "Largest event", value: unknown ?? (totals.largestUsd === null ? <NoData reason="No liquidation in this window" /> : formatUsdFigure(totals.largestUsd)) },
      ],
    });
  }

  const fills = answer.trades.data;
  const large = fills ? largeFigures(fills, DEFAULT_FLOOR, answer.updatedAt) : null;
  if (large && fills && fillClass(fills, DEFAULT_FLOOR)) {
    const heldWords = large.held ? ` ${large.held.label}` : "";
    chapters.push({
      id: "trades",
      subject: "Large trades",
      title: large.trades === 0 ? `No trade of ${floorWords(DEFAULT_FLOOR)} or more held` : `${formatCount(large.trades)} trades of ${floorWords(DEFAULT_FLOOR)} or more`,
      text: large.trades === 0 ? `The service holds no trade of ${floorWords(DEFAULT_FLOOR)} or more on ${name}${heldWords}.` : `Of the trades the service holds${heldWords}, ${formatCount(large.trades)} were of ${floorWords(DEFAULT_FLOOR)} or more, ${formatUsdFigure(large.volumeUsd)} in all.`,
      caption: `Trades of ${floorWords(DEFAULT_FLOOR)} or more`,
      note: `Every count is of the trades held, not of the whole window. Source ${dexed("trades", "trades", answer.trades)}.`,
      facts: [
        { id: "count", label: "Trades held", value: formatCount(large.trades) },
        { id: "vol", label: "Traded", value: formatUsdFigure(large.volumeUsd) },
        { id: "buy", label: "Taker buys", value: large.takerSeen ? `${formatCount(large.takerBuy.count)}, ${formatUsdFigure(large.takerBuy.usd)}` : <NoData reason="No trade held says who took the liquidity" /> },
        { id: "sell", label: "Taker sells", value: large.takerSeen ? `${formatCount(large.takerSell.count)}, ${formatUsdFigure(large.takerSell.usd)}` : <NoData reason="No trade held says who took the liquidity" /> },
        { id: "largest", label: "Largest trade", value: large.largest ? formatUsdFigure(large.largest.sizeUsd) : <NoData reason="No trade held" /> },
      ],
    });
  }

  const twaps = answer.twaps.data;
  if (twaps) {
    const twap = twapFacts(twaps);
    chapters.push({
      id: "twaps",
      subject: "TWAPs",
      title: `${formatCount(twap.running)} TWAP orders running`,
      text: `${formatCount(twap.started)} TWAP orders started on ${name} in the last 24 hours and ${formatCount(twap.running)} are running now, with ${formatUsdFigure(twap.leftUsd)} left to execute${twap.estimated ? " (an estimate)" : ""}.`,
      caption: "TWAP orders in 24 hours",
      note: `Left to execute is valued at the mid price${twap.estimated ? "; for orders the service does not count from the live book, it is the share of the time elapsed" : ""}. Source ${dexed("twaps", "TWAP orders", answer.twaps)}.`,
      facts: [
        { id: "running", label: "Running now", value: formatCount(twap.running) },
        { id: "started", label: "Started in 24 hours", value: formatCount(twap.started) },
        { id: "left", label: twap.estimated ? "Left to execute, est." : "Left to execute", value: formatUsdFigure(twap.leftUsd) },
        { id: "buy", label: "Left to buy", value: formatUsdFigure(twap.buyLeftUsd) },
        { id: "sell", label: "Left to sell", value: formatUsdFigure(twap.sellLeftUsd) },
      ],
    });
  }

  const closed = answer.closed.data;
  if (closed && closed.summary.totalTrades > 0) {
    const round = closedFacts(closed);
    chapters.push({
      id: "closed",
      subject: "Closed trades",
      title: `${formatCount(round.trades)} round trips closed`,
      text: `Over all time ${formatCount(round.trades)} positions were closed on ${name}, with a net result of ${formatUsdFigure(round.pnlUsd, { signed: true })} before fees.`,
      caption: "Closed trades, all time",
      note: `A closed trade is a position taken and closed, whatever its size. Source ${dexed("closed", "closed trades", answer.closed)}.`,
      facts: [
        { id: "n", label: "Closed trades", value: formatCount(round.trades) },
        { id: "pnl", label: "Net result, before fees", value: formatUsdFigure(round.pnlUsd, { signed: true }) },
        { id: "fees", label: "Fees", value: formatUsdFigure(round.feesUsd) },
        { id: "volume", label: "Volume", value: formatUsdFigure(round.volumeUsd) },
      ],
    });
  }

  const now = traders?.now.data ?? null;
  const held = now ? traderFacts(now) : null;
  if (held && traders) {
    chapters.push({
      id: "traders",
      subject: "Top traders",
      title: `${formatShare(held.longShare, 1)} of what the top traders hold is long`,
      text: `The wallets of the leaderboard hold ${formatUsdFigure(held.longNotional)} long and ${formatUsdFigure(held.shortNotional)} short on ${name}, a net of ${formatUsdFigure(held.netNotional, { signed: true })}.`,
      caption: "What the leaderboard wallets hold now",
      note: `The cohort is the wallets of Hyperliquid's leaderboard, not the whole market. Source ${dexed("traders", "positions of the leaderboard wallets", traders.now)}.`,
      facts: [
        { id: "long", label: "Long", value: `${formatUsdFigure(held.longNotional)}, ${formatCount(held.longCount)} wallets` },
        { id: "short", label: "Short", value: `${formatUsdFigure(held.shortNotional)}, ${formatCount(held.shortCount)} wallets` },
        { id: "net", label: "Net", value: formatUsdFigure(held.netNotional, { signed: true }) },
        { id: "oi", label: "Long, of open interest", value: held.shareOfOi.long === null ? <NoData reason="The open interest is not known" /> : formatShare(held.shareOfOi.long, 1) },
      ],
    });
  }

  const events = answer.events.data;
  if (events && events.rows.length > 0) {
    chapters.push({
      id: "changes",
      subject: "Changes",
      title: events.rows.length === 1 ? "1 change on record" : `${formatCount(events.rows.length)} changes on record`,
      text: `The latest change: ${eventWords(events.rows[0]).text.toLowerCase()}.`,
      caption: "Changes the service saw",
      note: `Newest first. Source ${own("journal", "journal of listing, leverage, margin and cap changes", answer.events.readAt)}.`,
      facts: events.rows.slice(0, 8).map((event) => ({ id: `${event.time}-${event.kind}`, label: `${formatUtcDay(event.time)} ${formatUtcClock(event.time)} UTC`, value: eventWords(event).text })),
    });
  }

  const readAt = Math.max(answer.updatedAt, ...[price.data?.series.readAt, cost.data?.row.readAt, liquidations.data?.totals.readAt].filter((ms): ms is number => typeof ms === "number"));
  const dated = new Date(readAt);

  return (
    <PageSection className="space-y-0">
      <ReportSheet
        kicker={`Perpetuals · ${name}`}
        title={`${name} trades at ${formatMarketPrice(facts.price)}, ${move} in 24 hours`}
        deck={facts.fundingYr === null ? undefined : `Funding is ${formatFundingYearPercent(facts.fundingYr)} a year${facts.payer === null ? "" : `, paid by ${facts.payer}`}, with ${formatUsdFigure(facts.oiUsd)} of open interest.`}
        readAt={dated}
        findings={chapters.map((chapter) => ({ id: `report-${chapter.id}`, text: chapter.title }))}
        figure={undefined}
        sources={sources.list()}
      >
        {chapters.map((chapter, index) => (
          <div key={chapter.id}>
            <ReportChapter
              id={`report-${chapter.id}`}
              n={index + 1}
              subject={chapter.subject}
              title={chapter.title}
              figure={
                <ReportFigure label={`Table ${index + 1}`} caption={chapter.caption} note={chapter.note}>
                  <ReportTable caption={chapter.caption} columns={FACT_COLUMNS} rows={chapter.facts} rowId={(fact) => fact.id} />
                </ReportFigure>
              }
            >
              <p>{chapter.text}</p>
            </ReportChapter>
          </div>
        ))}
        <section aria-label="Method" className="mt-10 grid grid-cols-[56px_minmax(0,1fr)] gap-x-10 border-t-2 border-text-primary pt-5 max-[900px]:grid-cols-1">
          <h3 className="col-start-2 mb-1 text-[15px] font-semibold leading-6 max-[900px]:col-start-1">Method</h3>
          <div className="col-start-2 max-w-[72ch] space-y-3 text-[14px] leading-[22px] text-text-secondary max-[900px]:col-start-1">
            <p>The market figures come from one read of the live answer; each history is read once, hour by hour, over the last seven days. The price history is the mark price the service stores at the end of each hour, not candles, and begins the day the service started storing it.</p>
            <p>A figure the sources did not give is a dash with its reason, never a zero. A chapter whose data was not read is left out rather than written with a gap. The large trades and the top traders are counted over what the service holds, which the chapter says.</p>
          </div>
        </section>
      </ReportSheet>
    </PageSection>
  );
}
