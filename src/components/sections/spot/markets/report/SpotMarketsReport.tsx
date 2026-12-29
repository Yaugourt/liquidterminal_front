"use client";

import { useMemo, type ReactNode } from "react";
import { PageSection } from "@/components/common";
import { RankBar } from "@/components/socle/RankBar";
import { ReportChapter, ReportSheet } from "@/components/socle/ReportSheet";
import { formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatCount, formatUsdAxis } from "@/lib/formatters/numberFormatting";
import type { Block, SpotBookRow, SpotBracketRow, SpotMarkets, SpotMarketsBooks, SpotMarketsDayPoint, SpotPairRow } from "@/services/spot";
import type { SpotBookHoursData } from "@/services/spot/book-hours";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { createSourceList, ReportFigure, ReportWaiting } from "../../../perpetuals/shared/report-parts";
import { track, type FitColumn } from "../../../hip3/shared/fitColumns";
import { costCell, depthCell, spreadCell } from "../../shared/book-cells";
import { readSpanText, shareText, volumeText } from "../../shared/labels";
import { noted, ReportMethod, sourceText } from "../../shared/report-parts";
import { FitTable, LinesTable, type Line } from "../../shared/report-tables";
import { changeValue, PairName, priceValue, volumeValue } from "../cells";
import { bracketLabel, bridgedTotals, colouredPairs, dayTotal, oldestReadAt, otherVolume, quoteTotals, type PairSeries, type QuoteTotal } from "../model";
import { hoursChapter } from "./HoursChapter";
import { BreadthCharts } from "../panels/BreadthPanel";
import { buildSpotMarketsReport, FIGURE_PAIRS, REPORT_PAIRS, type SpotMarketsChapter } from "./model";
import { PairLinks, TokenLink } from "../../shared/TokenLink";

const share = (value: number | null) => (value === null ? <NoData reason="There is no volume to take a share of" /> : shareText(value));

/** The pairs a table of days can name on a narrow sheet: no column folds, so each row adds up to its total. */
const DAY_PAIRS = 2;

const dayColumns = (named: readonly PairSeries[]): ReadonlyArray<FitColumn<SpotMarketsDayPoint>> => [
  { id: "day", header: "UTC day", width: track(52, true), need: 52, fold: 0, cell: (row) => formatUtcDay(row.at) },
  ...named.map((pair, index) => ({ id: `pair${index}`, header: pair.name, width: track(50), need: 50, fold: 0, numeric: true, cell: (row: SpotMarketsDayPoint) => volumeText(row.series[pair.index] ?? 0) })),
  { id: "other", header: "Others", width: track(50), need: 50, fold: 0, numeric: true, cell: (row) => volumeText(otherVolume(row, named)) },
  { id: "total", header: "Total", width: track(56), need: 56, fold: 0, numeric: true, cell: (row) => volumeText(dayTotal(row)) },
];

const PAIR_COLUMNS: ReadonlyArray<FitColumn<SpotPairRow>> = [
  { id: "pair", header: "Pair", width: track(112, true), need: 112, fold: 0, cell: (row) => <PairName pair={row} bridged={row.bridged} /> },
  { id: "volume", header: "Volume", width: track(64), need: 64, fold: 0, numeric: true, cell: volumeValue },
  { id: "share", header: "Share", width: track(52), need: 52, fold: 1, numeric: true, cell: (row) => share(row.share) },
  { id: "price", header: "Price", width: track(84), need: 84, fold: 2, numeric: true, cell: priceValue },
  { id: "change", header: "24h", width: track(72), need: 72, fold: 0, numeric: true, cell: changeValue },
];

const bookColumns = (rules: SpotMarketsBooks["rules"]): ReadonlyArray<FitColumn<SpotBookRow>> => [
  { id: "pair", header: "Pair", width: track(104, true), need: 104, fold: 0, cell: (row) => <PairName pair={row} bridged={row.bridged} /> },
  { id: "volume", header: "Volume", width: track(64), need: 64, fold: 2, numeric: true, cell: (row) => volumeText(row.volume24h) },
  { id: "spread", header: "Spread, bp", width: track(68), need: 68, fold: 0, numeric: true, cell: spreadCell },
  { id: "depth", header: `Depth ±${formatCount(rules.bandBp)} bp`, width: track(104), need: 104, fold: 1, numeric: true, cell: (row) => depthCell(row, rules) },
  { id: "cost", header: "Cost, bp", width: track(104), need: 104, fold: 0, numeric: true, cell: (row) => costCell(row, rules) },
];

const BRACKET_COLUMNS: ReadonlyArray<FitColumn<SpotBracketRow>> = [
  { id: "bracket", header: "A pair's volume", width: track(96, true), need: 96, fold: 0, cell: bracketLabel },
  { id: "pairs", header: "Pairs", width: track(48), need: 48, fold: 0, numeric: true, cell: (row) => formatCount(row.pairs) },
  { id: "volume", header: "Volume", width: track(72), need: 72, fold: 0, numeric: true, cell: (row) => volumeText(row.volume24h) },
  { id: "share", header: "Share", width: track(56), need: 56, fold: 1, numeric: true, cell: (row) => share(row.share) },
];

const QUOTE_COLUMNS: ReadonlyArray<FitColumn<QuoteTotal>> = [
  { id: "quote", header: "Quote", width: track(76, true), need: 76, fold: 0, cell: (row) => <TokenLink token={row.token} className="truncate" /> },
  { id: "pairs", header: "Pairs", width: track(56), need: 56, fold: 0, numeric: true, cell: (row) => formatCount(row.pairs) },
  { id: "traded", header: "Traded", width: track(56), need: 56, fold: 1, numeric: true, cell: (row) => formatCount(row.traded) },
  { id: "volume", header: "Volume", width: track(72), need: 72, fold: 0, numeric: true, cell: (row) => volumeText(row.volume) },
];

/**
 * The Report of the Spot Markets tab: the same page written on paper, from the answer the screen already holds (no second
 * read). The title is the strongest finding, Figure 1 the largest pairs, then one chapter per subject with its table, the
 * method and the numbered sources with their read times. A block that was not read leaves its chapter unwritten.
 */
export function SpotMarketsReport({ data, hours, onRetry }: { data: SpotMarkets; hours: Block<SpotBookHoursData> | null; onRetry: () => void }) {
  const phone = useIsPhone();
  const model = useMemo(() => buildSpotMarketsReport(data), [data]);
  const readAt = oldestReadAt(data);
  if (model.chapters.length === 0 || readAt === null) return <ReportWaiting failed={false} onRetry={onRetry} loadingText="Nothing to report yet" />;

  const sources = createSourceList();
  const cite = (key: keyof Omit<SpotMarkets, "asOf">, what: string) => sources.cite(key, sourceText(what, data[key] as Block<unknown>));
  const pairsSource = () => cite("pairs", "the list of the spot pairs, their 24 hour figures and their deployers");
  const counters = { table: 0 };
  const label = () => `Table ${++counters.table}`;

  const rows = data.pairs.data?.rows ?? [];
  const top = rows.filter((row) => row.traded === true).slice(0, REPORT_PAIRS);
  const largest = top.slice(0, FIGURE_PAIRS);
  const figureOne =
    largest.length > 0 ? (
      <ReportFigure label="Figure 1" caption={`The ${formatCount(largest.length)} largest pairs by 24 hour volume`} note={noted("Volumes in dollars.", data.pairs, [pairsSource()])}>
        <RankBar
          caption="The largest pairs by 24 hour volume"
          head={["Pair", "", "Volume", "Share"]}
          rows={largest.map((row) => ({ id: row.coin, label: <PairLinks pair={row} />, segments: [{ value: row.volume24h ?? 0, tone: "hip3" }], value: volumeText(row.volume24h ?? 0), share: share(row.share) }))}
          max={Math.max(1, ...largest.map((row) => row.volume24h ?? 0))}
        />
      </ReportFigure>
    ) : undefined;

  const draw = (chapter: SpotMarketsChapter): { label: string; caption: string; note: ReactNode; figure: ReactNode } | null => {
    switch (chapter.id) {
      case "glance": {
        const g = data.glance.data;
        if (!g) return null;
        const lines: Line[] = [
          { id: "total", label: "Pairs", value: formatCount(g.pairs.total) },
          { id: "traded", label: "Traded in 24h", value: formatCount(g.pairs.traded) },
          { id: "idle", label: "No trade in 24h", value: formatCount(g.pairs.idle) },
          { id: "volume", label: "Volume, 24h", value: volumeText(g.volume24h) },
          ...(g.largestPair ? [{ id: "largest", label: <><PairLinks pair={g.largestPair} />, 24h</>, value: volumeText(g.largestPair.volume24h) }] : []),
          { id: "large", label: `Pairs over ${formatUsdAxis(g.large.minVolumeUsd)}`, value: formatCount(g.large.pairs) },
          { id: "largeVolume", label: "Their volume", value: volumeText(g.large.volume24h) },
          { id: "priced", label: "Pairs with a price", value: formatCount(g.pairs.withPrice) },
          { id: "unpriced", label: "Pairs with no price", value: formatCount(g.pairs.withoutPrice) },
        ];
        return { label: label(), caption: "The spot pairs in 24 hours", note: noted("Outcome and perpetual markets are not counted.", data.glance, [cite("glance", "the list of the spot pairs and their 24 hour figures")]), figure: <LinesTable caption="The spot pairs in 24 hours" head="Measure" rows={lines} /> };
      }
      case "days": {
        const d = data.days.data;
        if (!d) return null;
        const week = [...d.points.slice(-7)].reverse();
        const named = colouredPairs(d).slice(0, DAY_PAIRS);
        const held = d.pairsRead === d.pairsTotal ? "All the pairs are held." : `Holds ${formatCount(d.pairsRead)} of ${formatCount(d.pairsTotal)} pairs.`;
        return {
          label: label(),
          caption: `Volume by day, the last ${formatCount(week.length)} full days`,
          note: noted(`${held} The pairs named are among the largest of the last ${formatCount(d.points.length)} days. A day is a UTC day.`, data.days, [cite("days", "the daily candles of the spot pairs")]),
          figure: <FitTable caption="Volume by day" columns={dayColumns(named)} rows={week} rowId={(row) => String(row.at)} />,
        };
      }
      case "breadth": {
        const block = data.breadth;
        const b = block?.data;
        if (!block || !b) return null;
        const held = b.pairsRead === b.pairsTotal ? "All the pairs are held." : `Holds ${formatCount(b.pairsRead)} of ${formatCount(b.pairsTotal)} pairs.`;
        return {
          label: label(),
          caption: `Breadth by day, the last ${formatCount(b.points.length)} full days`,
          note: noted(`${held} Pairs listed today only. A day is a UTC day, and its dollar volume an estimate.`, block, [cite("days", "the daily candles of the spot pairs")]),
          figure: <BreadthCharts data={b} />,
        };
      }
      case "brackets": {
        const b = data.brackets.data;
        if (!b) return null;
        return {
          label: label(),
          caption: "The traded pairs by size of their 24 hour volume",
          note: noted("A pair with no trade is in no row.", data.brackets, [cite("brackets", "the 24 hour volumes of the spot pairs")]),
          figure: (
            <FitTable caption="Pairs by volume" columns={BRACKET_COLUMNS} rows={b.rows} rowId={(row) => String(row.minUsd)} />
          ),
        };
      }
      case "pairs":
        return {
          label: label(),
          caption: `The ${formatCount(top.length)} most traded pairs`,
          note: noted("The price is the mid of the book, in the quote token.", data.pairs, [pairsSource()]),
          figure: <FitTable caption="The most traded pairs" columns={PAIR_COLUMNS} rows={top} rowId={(row) => row.coin} />,
        };
      case "books": {
        const b = data.books.data;
        if (!b) return null;
        const { readFrom, readTo } = b.summary;
        // The depth is folded on a phone: its note goes with it.
        const least = phone ? "" : ` Depth marked min: the ${formatCount(b.rules.levels)} levels read stop inside the band.`;
        const when = readFrom !== null && readTo !== null ? `Books read ${readSpanText(readFrom, readTo)}. ` : "";
        return {
          label: label(),
          caption: `Spread, depth and cost of the ${formatCount(b.rows.length)} largest pairs`,
          note: noted(
            `${when}Cost: the worse of a buy and a sell of $${formatCount(b.rules.orderUsd)}.${least}`,
            data.books,
            [cite("books", "the order books of the largest spot pairs")]
          ),
          figure: <FitTable caption="Book cost of the largest pairs" columns={bookColumns(b.rules)} rows={b.rows} rowId={(row) => row.coin} />,
        };
      }
      case "quotes": {
        if (rows.length === 0) return null;
        const bridged = bridgedTotals(rows);
        const atLeast = bridged.unknown > 0 ? ", at least" : "";
        const lines: Line[] = [
          { id: "pairs", label: `Pairs on a bridged asset${atLeast}`, value: formatCount(bridged.pairs) },
          { id: "volume", label: `Their volume, 24h${atLeast}`, value: volumeText(bridged.volume) },
        ];
        return {
          label: label(),
          caption: "The quote tokens and the bridged assets",
          note: noted("Volumes in dollars.", data.pairs, [pairsSource()]),
          figure: (
            <div className="space-y-4">
              <FitTable caption="The quote tokens of the pairs" columns={QUOTE_COLUMNS} rows={quoteTotals(rows)} rowId={(row) => String(row.token.index)} />
              <LinesTable caption="The bridged assets" head="Bridged assets" rows={lines} />
            </div>
          ),
        };
      }
    }
  };

  // Figure 1 is drawn before the chapters, so its source is the first one cited; the chapters come before the list too.
  const drawn: Array<{ chapter: Pick<SpotMarketsChapter, "subject" | "title" | "text" | "part"> & { id: string }; figure: ReturnType<typeof draw> }> = model.chapters.map((chapter) => ({ chapter, figure: draw(chapter) })).filter((entry) => entry.figure !== null);
  const byHour = hoursChapter(hours);
  if (byHour) {
    drawn.push({ chapter: { id: "hours", subject: byHour.subject, title: byHour.title, text: byHour.text }, figure: { label: label(), caption: byHour.caption, note: byHour.note(sources.cite("hours", byHour.source)), figure: byHour.figure } });
  }

  return (
    <PageSection className="space-y-0">
      <ReportSheet
        kicker="Spot · Markets"
        title={model.title}
        deck={model.deck}
        readAt={new Date(readAt)}
        findings={drawn.map(({ chapter }) => ({ id: `report-${chapter.id}`, text: chapter.title }))}
        figure={figureOne}
        sources={sources.list()}
      >
        {drawn.map(({ chapter, figure }, index) => (
          <div key={chapter.id}>
            {chapter.part && <h2 className="mt-12 text-[13px] font-semibold uppercase leading-5 tracking-[0.06em] text-text-tertiary">{chapter.part}</h2>}
            <ReportChapter id={`report-${chapter.id}`} n={index + 1} subject={chapter.subject} title={chapter.title} figure={figure ? <ReportFigure label={figure.label} caption={figure.caption} note={figure.note}>{figure.figure}</ReportFigure> : undefined}>
              <p>{chapter.text}</p>
            </ReportChapter>
          </div>
        ))}
        <ReportMethod paragraphs={model.method} />
      </ReportSheet>
    </PageSection>
  );
}
