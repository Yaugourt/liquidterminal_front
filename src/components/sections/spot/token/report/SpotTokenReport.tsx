"use client";

import type { ReactNode } from "react";
import { PageSection } from "@/components/common";
import { ReportChapter, ReportSheet } from "@/components/socle/ReportSheet";
import { formatReadTime, formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatCount, formatUsdFigure, truncateAddress } from "@/lib/formatters/numberFormatting";
import type { TokenHolderRow } from "@/services/market/spot/types";
import { useSpotCandles, useSpotHolders, type Block, type SpotTokenPage, type SpotTokenPair } from "@/services/spot";
import { track, type FitColumn } from "../../../hip3/shared/fitColumns";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { createSourceList, ReportFigure, ReportWaiting } from "../../../perpetuals/shared/report-parts";
import { BOOK_REASON_TEXT, spreadCell } from "../../shared/book-cells";
import { AddressLink, Missing } from "../../shared/cells";
import { PAIR_PRICE_REASON, PAIR_VOLUME_REASON, TOKEN_VOLUME_REASON } from "../../shared/figure-reasons";
import { amountText, capReason, priceText, shareText, volumeText } from "../../shared/labels";
import { newestRead, oldestRead } from "../../shared/read-times";
import { noted, ReportMethod, sourceText } from "../../shared/report-parts";
import { FitTable, LinesTable, type Line } from "../../shared/report-tables";
import { TokenLink } from "../../shared/TokenLink";
import { CandleChart } from "../CandleChart";
import { candleFacts, HOLDERS_SHOWN, holderShare, roleOf, shownPair, startsLate } from "../model";
import { originFacts } from "../origin";
import { gapReason, gapText, perpStatus } from "../perp";
import { isSystemAddress } from "../panels/HoldersPanel";
import { buildSpotTokenReport, type HolderFacts, type SpotTokenChapterId } from "./model";

const BLOCKS = ["head", "pairs", "quoteOf", "trades", "supply", "origin", "perp"] as const;

const PAIR_COLUMNS: ReadonlyArray<FitColumn<SpotTokenPair>> = [
  { id: "pair", header: "Pair", width: track(96, true), need: 96, fold: 0, cell: (row) => <span className="truncate">{row.name}</span> },
  { id: "price", header: "Price", width: track(72), need: 72, fold: 1, numeric: true, cell: (row) => (row.price === null ? <NoData reason={PAIR_PRICE_REASON[row.priceReason ?? "no_context"].long} /> : priceText(row.price)) },
  { id: "volume", header: "Volume", width: track(72), need: 72, fold: 0, numeric: true, cell: (row) => (row.volume24h === null ? <NoData reason={PAIR_VOLUME_REASON[row.volumeReason ?? "no_context"].long} /> : volumeText(row.volume24h)) },
  { id: "share", header: "Share", width: track(52), need: 52, fold: 0, numeric: true, cell: (row) => (row.shareOfToken === null ? <NoData reason="There is no volume to take a share of" /> : shareText(row.shareOfToken)) },
  { id: "spread", header: "Spread, bp", width: track(104), need: 104, fold: 2, numeric: true, cell: (row) => (row.book.reason === null ? spreadCell(row.book) : <Missing word={BOOK_REASON_TEXT[row.book.reason].short} reason={BOOK_REASON_TEXT[row.book.reason].long} />) },
];

type QuotedRow = NonNullable<SpotTokenPage["quoteOf"]["data"]>["rows"][number];

const QUOTED_COLUMNS: ReadonlyArray<FitColumn<QuotedRow>> = [
  { id: "pair", header: "Pair", width: track(120, true), need: 120, fold: 0, cell: (row) => (
    <span className="truncate">
      <TokenLink token={row.base} />/{row.quote.name}
    </span>
  ) },
  { id: "volume", header: "Volume", width: track(72), need: 72, fold: 0, numeric: true, cell: (row) => (row.volume24h === null ? <NoData reason="The volume of this pair is not read" /> : volumeText(row.volume24h)) },
  { id: "share", header: "Share", width: track(52), need: 52, fold: 0, numeric: true, cell: (row) => (row.share === null ? <NoData reason="There is no volume to take a share of" /> : shareText(row.share)) },
];

interface HolderLine extends TokenHolderRow {
  rank: number;
}

const holderColumns = (total: number, system: (address: string) => boolean): ReadonlyArray<FitColumn<HolderLine>> => [
  { id: "rank", header: "#", width: "24px", need: 24, fold: 0, cell: (row) => row.rank },
  { id: "address", header: "Address", width: track(150, true), need: 150, fold: 0, cell: (row) => (
    <span className="flex min-w-0 items-center gap-1.5">
      <AddressLink address={row.address} />
      {system(row.address) && <span className="text-[12px] text-text-tertiary">system</span>}
    </span>
  ) },
  { id: "share", header: "Share", width: track(52), need: 52, fold: 0, numeric: true, cell: (row) => holderShare(row.amount, total) },
  { id: "balance", header: "Balance", width: track(72), need: 72, fold: 1, numeric: true, cell: (row) => amountText(row.amount) },
];

/** The token id in full; on a phone its ends only, so the labels beside it keep their column. */
const TokenId = ({ id }: { id: string }) => (
  <>
    <span className="max-[760px]:hidden">{id}</span>
    <span className="min-[761px]:hidden" title={id}>
      {truncateAddress(id)}
    </span>
  </>
);

interface ReportBodyProps {
  page: SpotTokenPage;
  index: number;
  shown: string | null;
}

/** The Report of one token once its page is read: it reads the daily candles and the holder list the screen reads. */
function ReportBody({ page, index, shown }: ReportBodyProps) {
  const head = page.head.data;
  const pair = shownPair(page, shown);
  const role = roleOf(page);
  const candles = useSpotCandles(index, pair?.coin ?? null, "1d", true);
  const holdersRead = useSpotHolders(head?.holdersName ?? null, HOLDERS_SHOWN);
  const list = holdersRead.list;
  const holderRows: HolderLine[] = (list?.holders ?? []).map((row, i) => ({ ...row, rank: i + 1 }));
  const first = holderRows[0];
  const facts: HolderFacts | null =
    head && list && first && list.totalBalance > 0
      ? { holders: list.holdersCount, total: list.totalBalance, largest: first.amount, largestIsSystem: isSystemAddress(first.address, head), shown: holderRows.length }
      : null;
  const model = buildSpotTokenReport(page, pair, facts);
  const readAt = oldestRead(page, BLOCKS) ?? newestRead(page, BLOCKS);
  if (readAt === null || model.chapters.length === 0) return <ReportWaiting failed={false} onRetry={holdersRead.refetch} loadingText="Nothing to report yet" />;

  const name = head?.token.name ?? pair?.base.name ?? "Token";
  const sources = createSourceList();
  const cite = (key: (typeof BLOCKS)[number], what: string) => sources.cite(key, sourceText(what, page[key] as Block<unknown>));
  const counters = { table: 0 };
  const label = () => `Table ${++counters.table}`;

  const candleBlock = candles.answer?.candles ?? null;
  const candleRows = candleBlock?.data?.rows ?? [];
  let figureOne: ReactNode;
  if (pair && candles.answer && candleBlock && candleRows.some((candle) => candle.n > 0)) {
    const n = sources.cite("candles", sourceText(`the daily candles of ${pair.name}`, candleBlock));
    const first = candleFacts(candleRows);
    const firstDay = first && candleBlock.readAt !== null && startsLate(first.firstAt, candles.answer.windowMs, candleBlock.readAt) ? ` The first trade of the window is on ${formatUtcDay(first.firstAt)}.` : "";
    figureOne = (
      <ReportFigure label="Figure 1" caption={`${pair.name}, one candle a day over ${formatCount(Math.round(candles.answer.windowMs / 86_400_000))} days`} note={noted(`Prices in ${pair.quote.name}, volume in ${name}.${firstDay}`, candleBlock, [n])}>
        <div className="flex h-[260px] flex-col">
          <CandleChart rows={candleRows} interval="1d" windowMs={candles.answer.windowMs} to={candleBlock.readAt ?? candleRows[candleRows.length - 1].t} unit={name} label={`Daily candles of ${pair.name}`} />
        </div>
      </ReportFigure>
    );
  }

  const draw = (id: SpotTokenChapterId): { caption: string; note: ReactNode; figure: ReactNode; label: string } | null => {
    switch (id) {
      case "facts": {
        const supply = page.supply.data;
        const cap = head ? capReason(head.marketCap) : null;
        const amount = (value: number | null) => (value === null ? <NoData reason="The details of this token are not read" /> : amountText(value));
        const lines: Line[] = [
          { id: "index", label: "Token number", value: `#${index}` },
          ...(head ? [{ id: "tokenId", label: "Token id", value: <TokenId id={head.tokenId} /> }] : []),
          ...(head?.fullName ? [{ id: "full", label: "Full name", value: head.fullName }] : []),
          ...(head && role === "base"
            ? [
                { id: "volume", label: "Volume, 24h", value: head.volume24h === null ? <NoData reason={TOKEN_VOLUME_REASON[head.volumeReason ?? "no_context"].long} /> : volumeText(head.volume24h) },
                { id: "cap", label: "Market cap", value: head.marketCap.usd !== null ? formatUsdFigure(head.marketCap.usd) : <Missing word={cap?.short ?? "not computed"} reason={cap?.long ?? "The market cap is not computed"} /> },
              ]
            : []),
          ...(supply
            ? [
                { id: "circulating", label: "Circulating", value: amount(supply.circulating) },
                { id: "max", label: "Maximum", value: supply.maxSupplyNotSet === true ? "no maximum" : amount(supply.max) },
                { id: "total", label: "Total", value: amount(supply.total) },
                { id: "future", label: "Future emissions", value: amount(supply.futureEmissions) },
              ]
            : []),
        ];
        const block = page.supply.data ? page.supply : page.head;
        return { label: label(), caption: `${name} now`, note: noted("Amounts in the token.", block, [cite(page.supply.data ? "supply" : "head", "the token's details and market figures")]), figure: <LinesTable caption={`Facts of ${name}`} head="Fact" rows={lines} /> };
      }
      case "pairs": {
        const rows = page.pairs.data?.rows ?? [];
        return {
          label: label(),
          caption: `The pairs with ${name} as base`,
          note: noted("Volumes in dollars; a price in the quote token of the pair.", page.pairs, [cite("pairs", "the pairs of the token and their order books")]),
          figure: <FitTable caption="Pairs of the token" columns={PAIR_COLUMNS} rows={rows} rowId={(row) => row.coin} />,
        };
      }
      case "holders": {
        const n = sources.cite(
          "holders",
          `Liquid Terminal, the holder list of the token${list && list.lastUpdate > 0 ? `, read ${formatReadTime(list.lastUpdate * 1000, "stamp")}` : ""}.`
        );
        return {
          label: label(),
          caption: `The largest holders of ${name}`,
          note: `A share is of the balances held. Source ${n}.`,
          figure: <FitTable caption="Largest holders" columns={holderColumns(list?.totalBalance ?? 0, (address) => (head ? isSystemAddress(address, head) : false))} rows={holderRows} rowId={(row) => row.address} />,
        };
      }
      case "perp": {
        const data = page.perp.data;
        const perp = data?.perp;
        if (!data || !perp) return null;
        const reason = perp.gap === null ? gapReason(perp, data.maxGap) : null;
        const mid = (value: number | null) => (value === null ? <NoData reason="No mid price" /> : priceText(value));
        const lines: Line[] = [
          { id: "spot", label: "Spot mid", value: mid(perp.spotMid) },
          { id: "perp", label: `${perp.coin} perpetual mid`, value: mid(perp.perpMid) },
          { id: "gap", label: "Difference", value: perp.gap === null ? <Missing word={reason?.short ?? "not given"} reason={reason?.long ?? "No difference is given"} /> : gapText(perp.gap) },
          { id: "status", label: "Perpetual", value: perpStatus(perp) },
        ];
        return { label: label(), caption: "Spot beside the perpetual", note: noted("The difference is spot over perpetual.", page.perp, [cite("perp", "the mid prices of the spot and perpetual markets")]), figure: <LinesTable caption="Spot and perpetual" head="Measure" rows={lines} /> };
      }
      case "origin": {
        const origin = page.origin.data;
        if (!origin) return null;
        const lines: Line[] = originFacts(origin, null).map((fact) => ({ id: fact.label, label: fact.label, value: fact.value }));
        return { label: label(), caption: "Where the token came from", note: noted("A dash is a figure that is not given.", page.origin, [cite("origin", origin.from === "sale" ? "the past sales of the deploy slots" : "the token's details")]), figure: <LinesTable caption="Origin of the token" head="Fact" rows={lines} /> };
      }
      case "quoteOf": {
        const quoted = page.quoteOf.data;
        if (!quoted) return null;
        return {
          label: label(),
          caption: `The pairs quoted in ${name}`,
          note: noted("Volumes in dollars; a share is of the volume of the pairs quoted in the token.", page.quoteOf, [cite("quoteOf", "the pairs quoted in the token")]),
          figure: <FitTable caption="Quoted pairs" columns={QUOTED_COLUMNS} rows={quoted.rows} rowId={(row) => row.coin} />,
        };
      }
    }
  };

  const drawn = model.chapters.map((chapter) => ({ chapter, figure: draw(chapter.id) })).filter((entry) => entry.figure !== null);

  return (
    <PageSection className="space-y-0">
      <ReportSheet kicker={`Spot · ${name} #${index}`} title={model.title} deck={model.deck} readAt={new Date(readAt)} findings={drawn.map(({ chapter }) => ({ id: `report-${chapter.id}`, text: chapter.title }))} figure={figureOne} sources={sources.list()}>
        {drawn.map(({ chapter, figure }, i) => (
          <div key={chapter.id}>
            <ReportChapter id={`report-${chapter.id}`} n={i + 1} subject={chapter.subject} title={chapter.title} figure={figure ? <ReportFigure label={figure.label} caption={figure.caption} note={figure.note}>{figure.figure}</ReportFigure> : undefined}>
              <p>{chapter.text}</p>
            </ReportChapter>
          </div>
        ))}
        <ReportMethod paragraphs={model.method} />
      </ReportSheet>
    </PageSection>
  );
}

/** The Report of one token: the same page written on paper, or the line that says it is being read. */
export function SpotTokenReport({ page, index, shown, failed, onRetry }: { page: SpotTokenPage | null; index: number | null; shown: string | null; failed: boolean; onRetry: () => void }) {
  if (page === null || index === null) return <ReportWaiting failed={failed} onRetry={onRetry} loadingText="Reading the figures" />;
  return <ReportBody page={page} index={index} shown={shown} />;
}
