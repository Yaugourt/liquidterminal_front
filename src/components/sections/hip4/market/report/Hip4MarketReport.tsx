"use client";

import type { ReactNode } from "react";
import { PageSection } from "@/components/common";
import { DataTable } from "@/components/socle/DataTable";
import { ReportChapter, ReportSheet } from "@/components/socle/ReportSheet";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { formatUtcClock, formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatCount, formatPct, formatUsdExact } from "@/lib/formatters/numberFormatting";
import { useHip4Fills, useHip4MarketCandles, type Hip4Candle, type Hip4MarketOutcome, type Hip4MarketPage, type Hip4MarketRef, type Hip4SettledRow } from "@/services/hip4";
import { createSourceList, readNote, ReportFigure, ReportWaiting } from "../../../perpetuals/shared/report-parts";
import { fitColumns, track, type FitColumn } from "../../../hip3/shared/fitColumns";
import { ageText, priceText } from "../../deployer/labels";
import { hourText, secondsText } from "../../activity/labels";
import { deployerLabel } from "../../shared/DeployerName";
import { categoryText, collateralText, contractsText } from "../../shared/labels";
import { useMarketBook } from "../book";
import { dayHourFacts, hoursOfDay, MIN_TRADED_HOURS, sizeFacts, sizeHours } from "../charts-model";
import { Ladder } from "../Ladder";
import { fullDate, fullDay, GONE_TEXT, listText, marketNumber, marketTitle, noPriceLine, outcomesText, payoutText, resultWord, sideWhy, STATE_TEXT } from "../labels";
import { anyPrice, dayCandles, drawnOutcomes, outcomeName, sideName, tradesOf, type DayCandle, type Hip4Trade } from "../model";
import type { SideLabel } from "../panels/TradesPanel";

const HOUR_MS = 3_600_000;
const REPORT_DAYS = 7;
const REPORT_TRADES = 10;
const BOOK_LEVELS = 5;

/** A date in a large title stays on one line. */
const held = (date: string) => date.replace(/ /g, "\u00a0");

const note = (text: string, source: number) => `${text} Source ${source}.`.trim();

/** A table on paper, its columns fitted to the width of the sheet: it never scrolls sideways. */
function Fitted<T>({ caption, columns, rows, rowId, rowHeight = 30 }: { caption: string; columns: ReadonlyArray<FitColumn<T>>; rows: readonly T[]; rowId: (row: T) => string; rowHeight?: 30 | 38 }) {
  const [boxRef, boxWidth] = useMeasuredWidth<HTMLDivElement>();
  // A name can take several lines on paper: the rows of these tables are as tall as their text.
  return (
    <div ref={boxRef} className="min-w-0 [&_[role=cell]]:h-auto [&_[role=cell]]:min-h-[var(--rh)] [&_[role=cell]]:py-1">
      <DataTable caption={caption} columns={fitColumns(columns, boxWidth)} rows={rows} rowId={rowId} rowHeight={rowHeight} />
    </div>
  );
}

const wrapped = (text: string) => <span className="block whitespace-normal break-words text-[13px] leading-[18px] [overflow-wrap:anywhere]">{text}</span>;

/** The chapter of a report whose figure could not be read: a line in its place. */
const line = (text: string) => <p className="border-t-2 border-text-primary py-3 text-[14px] leading-[22px] text-text-secondary">{text}</p>;

interface Chapter {
  id: string;
  subject: string;
  title: string;
  text: string;
  body: ReactNode;
}

export interface Hip4MarketReportProps {
  market: Hip4MarketRef;
  page: Hip4MarketPage;
  /** The outcome whose book, prices and name the sheet writes: the one chosen on the page. */
  outcomeId: number | null;
  sideLabel: SideLabel;
}

/**
 * The Report of one market: the page written on paper. An open market: its outcomes or sides, the book of one outcome, its
 * trade prices by day, its latest trades and its rules. A settled one: what each side pays and what is not served. The
 * market's title stands in a box of its own, as written; no sentence of ours repeats it.
 */
export function Hip4MarketReport(props: Hip4MarketReportProps) {
  const head = props.page.head.data;
  if (!head) return <ReportWaiting failed={props.page.head.data === null} onRetry={() => undefined} loadingText="The market is not read" />;
  return head.state === "settled" ? <SettledReport {...props} /> : <OpenReport {...props} />;
}

function Sheet({ page, title, deck, chapters, method, sources }: { page: Hip4MarketPage; title: string; deck: string; chapters: Chapter[]; method: string[]; sources: ReturnType<typeof createSourceList> }) {
  const head = page.head.data!;
  const figure = (
    <div data-report-market className="border-t-2 border-text-primary pt-3">
      <p className="text-[13px] leading-5 text-text-tertiary">{`${marketNumber(head)}, title as written`}</p>
      <p className="mt-1 break-words text-[18px] font-semibold leading-7 [overflow-wrap:anywhere]">{marketTitle(head)}</p>
      <p className="mt-2 text-[13px] leading-5 text-text-secondary">
        {[head.category === null ? null : categoryText(head.category), head.deployer.name === null ? null : `deployer: ${deployerLabel(head.deployer.name)}`].filter(Boolean).join(" · ")}
      </p>
    </div>
  );
  const readAt = page.head.readAt ?? page.result.readAt ?? 0;
  return (
    <PageSection className="space-y-0">
      <ReportSheet kicker={`HIP-4 · ${marketNumber(head)}`} title={title} deck={deck} readAt={new Date(readAt)} findings={chapters.map((chapter) => ({ id: chapter.id, text: chapter.title }))} figure={figure} sources={sources.list()}>
        {chapters.map((chapter, index) => (
          <ReportChapter key={chapter.id} id={chapter.id} n={index + 1} subject={chapter.subject} title={chapter.title} figure={chapter.body}>
            <p>{chapter.text}</p>
          </ReportChapter>
        ))}
        <section aria-label="Method" className="mt-10 grid grid-cols-[56px_minmax(0,1fr)] gap-x-10 border-t-2 border-text-primary pt-5 max-[900px]:grid-cols-1">
          <h3 className="col-start-2 mb-1 text-[15px] font-semibold leading-6 max-[900px]:col-start-1">Method</h3>
          <div className="col-start-2 max-w-[72ch] space-y-3 text-[14px] leading-[22px] text-text-secondary max-[900px]:col-start-1">
            {method.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </div>
        </section>
      </ReportSheet>
    </PageSection>
  );
}

/** The time of day that trades most, over the whole hours of the history; nothing under the floor of the chart. */
function busiestText(rows: readonly Hip4Candle[], readAt: number | null): string {
  if (rows.length === 0 || readAt === null) return "";
  const hours = sizeHours(rows, rows[0].t, Math.floor(readAt / HOUR_MS) * HOUR_MS - HOUR_MS);
  const facts = sizeFacts(hours).traded >= MIN_TRADED_HOURS ? dayHourFacts(hoursOfDay(hours)) : null;
  if (facts === null) return "";
  const { hour } = facts.busiest;
  return ` Over the ${formatCount(hours.length)} whole hours held, the hour from ${hourText(hour)} to ${hourText((hour + 1) % 24)} UTC traded the most: ${formatPct(facts.share)} of the contracts.`;
}

function OpenReport({ market, page, outcomeId, sideLabel }: Hip4MarketReportProps) {
  const head = page.head.data!;
  const closed = head.state === "awaiting";
  const isolated = head.kind === "outcome";
  const data = page.outcomes.data;
  const rows = drawnOutcomes(data?.rows ?? [], outcomeId);
  const chosen = data?.rows.find((row) => row.outcomeId === outcomeId) ?? null;
  const book = useMarketBook(chosen?.sides[0].coin ?? "", chosen !== null && !chosen.settled);
  const candles = useHip4MarketCandles(market, chosen?.outcomeId ?? 0, true);
  const fills = useHip4Fills(0, market);
  const answer = candles.data?.known === true ? candles.data.answer : null;
  const days = dayCandles(answer?.candles.data?.rows ?? [], REPORT_DAYS);
  const trades = tradesOf(fills.data?.fills.data?.rows ?? []).slice(0, REPORT_TRADES);
  const readAt = page.outcomes.readAt;
  const priced = !closed && anyPrice(rows);

  const sources = createSourceList();
  const list = () => sources.cite("list", `Hyperliquid, outcome markets with their 24 hour volumes and rules, read through Liquid Terminal${readNote(page.asOf.marketsAt)}.`);
  const trade = () => sources.cite("trades", `Hyperliquid, trades of the outcome markets received by Liquid Terminal's feed${readNote(fills.data?.fills.readAt ?? null)}.`);

  const price = (row: Hip4MarketOutcome, side: 0 | 1) => {
    const value = row.sides[side].price;
    if (value.value === null) return sideWhy(value).words;
    return `${priceText(value.value)}${value.at !== null && readAt !== null ? `, ${ageText(value.at, readAt)} old` : ""}`;
  };

  const name = chosen ? (isolated ? sideName(chosen, 0) : outcomeName(chosen)) : "";
  const contractsCell = (row: Hip4MarketOutcome) => (row.contracts24h === null ? "not read" : contractsText(row.contracts24h));

  const outcomeColumns: Array<FitColumn<Hip4MarketOutcome>> = [
    { id: "outcome", header: "Outcome", width: "minmax(0,1fr)", need: 120, fold: 0, cell: (row) => wrapped(outcomeName(row)) },
    ...(!priced ? [] : [{ id: "price", header: "Last price, Yes", width: track(128), need: 128, fold: 0, numeric: true, cell: (row: Hip4MarketOutcome) => price(row, 0) }]),
    { id: "contracts", header: "Contracts", width: track(72), need: 72, fold: 2, numeric: true, cell: contractsCell },
    { id: "share", header: "Share", width: track(48), need: 48, fold: 1, numeric: true, cell: (row) => (row.share === null ? "not read" : formatPct(row.share)) },
  ];
  const sides = chosen ? ([0, 1] as const).map((side) => ({ side, name: sideName(chosen, side) })) : [];
  const sideColumns: Array<FitColumn<(typeof sides)[number]>> = [
    { id: "side", header: "Side", width: "minmax(0,1fr)", need: 120, fold: 0, cell: (row) => wrapped(row.name) },
    ...(!priced ? [] : [{ id: "price", header: "Last price", width: track(128), need: 128, fold: 0, numeric: true, cell: (row: (typeof sides)[number]) => price(chosen!, row.side) }]),
  ];

  const lead = rows.find((row) => row.share !== null && row.share > 0);
  const chapters: Chapter[] = [];
  if (data && (!isolated || priced)) {
    chapters.push({
      id: "report-outcomes",
      subject: isolated ? "Sides" : "Outcomes",
      title: isolated ? "The last trade of each side" : lead?.share != null ? `One outcome holds ${formatPct(lead.share)} of the contracts` : "No contract traded in 24 hours",
      text: closed
        ? "The closing time has passed: no price and no sum of prices are given."
        : !priced
          ? noPriceLine(rows[0]?.sides[0].price.reason ?? null)
          : isolated
            ? "One book serves both sides, so a side that did not trade can take one minus the other side's price. A trade price is not a probability."
          : "Prices are those of the last trades of each Yes side, made at different times, so no sum is given. A trade price is not a probability.",
      body: (
        <ReportFigure label="Table 1" caption={isolated ? "The two sides" : "Outcomes, the most contracts first"} note={note(priced ? "Last price: the last trade received, with its age at the read." : "", list())}>
          {isolated ? <Fitted caption="The two sides" columns={sideColumns} rows={sides} rowId={(row) => String(row.side)} /> : <Fitted caption="Outcomes of the market" columns={outcomeColumns} rows={rows} rowId={(row) => String(row.outcomeId)} rowHeight={38} />}
        </ReportFigure>
      ),
    });
  }

  if (chosen) {
    const drawn = book.state === "live" || book.state === "reconnecting";
    chapters.push({
      id: "report-book",
      subject: closed ? "Orders left" : "Order book",
      title: closed ? "Orders left in the book of one outcome" : "The best prices of one outcome",
      text: closed
        ? "The market is closed: what rests in the book is what was left, not a quote."
        : "One book serves both sides, in the prices of the first side. It moves with every order.",
      body: drawn ? (
        <ReportFigure label="Table 2" caption={`Book of ${name}, ${BOOK_LEVELS} levels a side`} note={note(book.at === null ? "" : `As of ${formatUtcClock(book.at)} UTC.`, sources.cite("book", "HypeDexer, Hyperliquid order book, followed through Liquid Terminal."))}>
          <Ladder bids={book.bids} asks={book.asks} levels={BOOK_LEVELS} spread={!closed} />
        </ReportFigure>
      ) : (
        line(chosen.settled ? "This outcome has settled: it has no book." : book.state === "loading" ? "The book is being read." : book.state === "empty" ? "No order rests in this book." : "The book of this outcome is not served.")
      ),
    });
  }

  const dayColumns: Array<FitColumn<DayCandle>> = [
    { id: "day", header: "UTC day", width: track(56, true), need: 56, fold: 0, cell: (row) => <span className="mono">{formatUtcDay(row.day)}</span> },
    { id: "open", header: "Open", width: track(48), need: 48, fold: 3, numeric: true, cell: (row) => priceText(row.first) },
    { id: "high", header: "High", width: track(48), need: 48, fold: 2, numeric: true, cell: (row) => priceText(row.high) },
    { id: "low", header: "Low", width: track(48), need: 48, fold: 1, numeric: true, cell: (row) => priceText(row.low) },
    { id: "close", header: "Close", width: track(48), need: 48, fold: 0, numeric: true, cell: (row) => priceText(row.last) },
    { id: "contracts", header: "Contracts", width: track(72), need: 72, fold: 0, numeric: true, cell: (row) => contractsText(row.contracts) },
  ];
  if (chosen) {
    const highest = days.length > 0 ? Math.max(...days.map((day) => day.high)) : 0;
    const lowest = days.length > 0 ? Math.min(...days.map((day) => day.low)) : 0;
    chapters.push({
      id: "report-prices",
      subject: "Trade prices",
      title: days.length > 0 ? `Trade prices between ${priceText(lowest)} and ${priceText(highest)}` : "No trade price to report",
      text: `Each day sums its hours with a trade: the first and last price paid, the extremes and the contracts.${busiestText(answer?.candles.data?.rows ?? [], answer?.candles.readAt ?? null)}`,
      body:
        days.length > 0 ? (
          <ReportFigure label="Table 3" caption={`${name}, by UTC day, the last ${formatCount(days.length)} days with a trade`} note={note("The day of the read is not over.", sources.cite("candles", `${answer?.candles.source.includes("hypedexer") ? "HypeDexer" : "Hyperliquid"}, hourly candles of the outcome's trades${readNote(answer?.candles.readAt ?? null)}.`))}>
            <Fitted caption="Trade prices by day" columns={dayColumns} rows={days} rowId={(row) => String(row.day)} />
          </ReportFigure>
        ) : (
          line(candles.isLoading ? "The history is being read." : "No trade in the history served for this outcome.")
        ),
    });
  }

  const tradeColumns: Array<FitColumn<Hip4Trade>> = [
    { id: "time", header: "Time, UTC", width: track(116), need: 116, fold: 0, cell: ({ line: row }) => <span className="mono">{`${formatUtcDay(row.time)} ${secondsText(row.time)}`}</span> },
    { id: "side", header: "Side", width: "minmax(0,1fr)", need: 96, fold: 0, cell: ({ line: row }) => wrapped(sideLabel(row.outcomeId, row.outcomeSide)) },
    { id: "price", header: "Price", width: track(48), need: 48, fold: 0, numeric: true, cell: ({ line: row }) => priceText(row.px) },
    { id: "size", header: "Contracts", width: track(72), need: 72, fold: 1, numeric: true, cell: ({ line: row }) => formatCount(row.sz) },
    { id: "amount", header: "USDC", width: track(72), need: 72, fold: 2, numeric: true, cell: ({ line: row }) => formatUsdExact(row.notionalUsdc, 2) },
  ];
  chapters.push({
    id: "report-trades",
    subject: "Latest trades",
    title: trades.length > 0 ? `The latest trade was ${held(fullDate(trades[0].line.time))}` : "No trade received",
    text: "One line per trade, with the price of the side shown.",
    body:
      trades.length > 0 ? (
        <ReportFigure label="Table 4" caption={`The ${formatCount(trades.length)} latest trades of the market`} note={note("", trade())}>
          <Fitted caption="Latest trades of the market" columns={tradeColumns} rows={trades} rowId={(row) => row.key} rowHeight={38} />
        </ReportFigure>
      ) : (
        line(fills.data === null && fills.error === null ? "The trades are being read." : fills.data?.fills.data ? "Our feed has received no trade of this market." : "The trades are not read.")
      ),
  });

  const rules = page.rules.data;
  if (rules) {
    chapters.push({
      id: "report-rules",
      subject: "Rules",
      title: rules.text !== null ? "The rules, as written" : "The market's values, as written",
      text: "Written by whoever deployed the market, shown as plain text.",
      body: (
        <div className="border-t-2 border-text-primary pt-3">
          <p data-report-rules className="whitespace-pre-line break-words text-[13px] leading-5 [overflow-wrap:anywhere]">
            {rules.text ?? rules.raw.replaceAll("|", "\n")}
          </p>
          <p className="mt-3 text-[13px] leading-5 text-text-tertiary">
            {[...rules.times.map((time) => `${time.label}: ${fullDate(time.at)}`), rules.feeScale === null ? null : `Fee scale: ${rules.feeScale}`, rules.templatesReadAt == null ? null : `Template read: ${fullDate(rules.templatesReadAt)}`].filter(Boolean).map((fact) => `${fact}. `)}
            {`Source ${list()}.`}
          </p>
        </div>
      ),
    });
  }

  const contracts = head.contracts24h === null ? "contracts not read" : `${contractsText(head.contracts24h)} contracts in 24 hours`;
  const title = closed
    ? `${STATE_TEXT.awaiting}: no price is given`
    : head.closesAt === null
      ? `Live, ${contracts}`
      : `Live until ${held(fullDay(head.closesAt))}, ${contracts}`;
  const deck = [
    head.kind === "question" ? `A question of ${outcomesText(head.namedOutcomes ?? rows.length)}, and Other.` : "An outcome with two sides.",
    head.closesAt === null ? "Its description writes no closing time." : closed ? `It closed on ${fullDate(head.closesAt)}.` : `It closes on ${fullDate(head.closesAt)}.`,
    head.collateralUsdc === null ? "" : `Collateral, our estimate: ${collateralText(head.collateralUsdc)}.`,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <Sheet
      page={page}
      title={title}
      deck={deck}
      chapters={chapters}
      sources={sources}
      method={[
        "The state of the market is judged when the list is read, not on the reader's clock.",
        "A last price is what a trade paid. It is not a probability worked out by Liquid Terminal, and no sum of prices is given without the books of every outcome read at one time.",
        "Contracts are shares of an outcome, not dollars. The collateral is our own estimate of the USDC held against the tokens outstanding.",
      ]}
    />
  );
}

function SettledReport({ page }: Hip4MarketReportProps) {
  const head = page.head.data!;
  const result = page.result.data;
  const rows = result?.rows ?? [];
  const question = head.kind === "question";
  const sources = createSourceList();
  const cite = () => sources.cite("result", `Hyperliquid and HypeDexer, the settled results held by Liquid Terminal${readNote(page.result.readAt)}.`);

  const sideRows = !question && rows.length > 0 ? [
    { side: "First side", pays: rows[0].result.fraction },
    { side: "Second side", pays: 1 - rows[0].result.fraction },
  ] : [];
  const sideColumns: Array<FitColumn<(typeof sideRows)[number]>> = [
    { id: "side", header: "Side", width: "minmax(0,1fr)", need: 120, fold: 0, cell: (row) => row.side },
    { id: "pays", header: "Pays, USDC", width: track(96), need: 96, fold: 0, numeric: true, cell: (row) => payoutText(row.pays) },
  ];
  const outcomeColumns: Array<FitColumn<Hip4SettledRow>> = [
    { id: "outcome", header: "Outcome", width: "minmax(0,1fr)", need: 120, fold: 0, cell: (row) => wrapped(row.outcomeName ?? `Outcome ${row.outcomeId}`) },
    { id: "result", header: "Result", width: track(56), need: 56, fold: 0, cell: (row) => resultWord(row.result) },
    { id: "yes", header: "Yes pays", width: track(64), need: 64, fold: 1, numeric: true, cell: (row) => payoutText(row.result.fraction) },
    { id: "no", header: "No pays", width: track(64), need: 64, fold: 2, numeric: true, cell: (row) => payoutText(1 - row.result.fraction) },
  ];
  const latest = rows.reduce((last, row) => (row.settledAt > last.settledAt ? row : last), rows[0]);
  const gone = (result?.gone ?? []).flatMap((entry) => (entry.figure !== "sideNames" && GONE_TEXT[entry.figure] ? [GONE_TEXT[entry.figure]] : []));

  const chapters: Chapter[] = result
    ? [
        {
          id: "report-result",
          subject: "Result",
          title: "What each side pays",
          text: "A result is what a contract pays at settlement, in USDC. It is never a price.",
          body: (
            <ReportFigure label="Table 1" caption="USDC for each contract held at settlement" note={note(question ? "" : "The side names are not kept after settlement.", cite())}>
              {question ? <Fitted caption="What each outcome pays" columns={outcomeColumns} rows={rows} rowId={(row) => String(row.outcomeId)} rowHeight={38} /> : <Fitted caption="What each side pays" columns={sideColumns} rows={sideRows} rowId={(row) => row.side} />}
            </ReportFigure>
          ),
        },
      ]
    : [];

  return (
    <Sheet
      page={page}
      title={latest ? `Settled on ${held(fullDay(latest.settledAt))}` : "Settled, result not read"}
      deck={[
        question ? `A question with ${outcomesText(rows.length)} settled.` : latest ? `Result: ${resultWord(latest.result)}.` : "",
        head.closesAt === null ? "" : `It closed on ${fullDate(head.closesAt)}.`,
      ]
        .filter(Boolean)
        .join(" ")}
      chapters={chapters}
      sources={sources}
      method={[
        `Not served after settlement: ${listText([...gone, "price history"])}. Latest trades are not shown for a settled market.`,
        "The result is the one Hyperliquid settled the market to; an instant written to the second is HypeDexer's, a detected one is the moment the market was seen gone.",
      ]}
    />
  );
}
