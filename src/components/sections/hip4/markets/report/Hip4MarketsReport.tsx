"use client";

import { useMemo, type ReactNode } from "react";
import { PageSection } from "@/components/common";
import { DataTable } from "@/components/socle/DataTable";
import { ReportChapter, ReportSheet } from "@/components/socle/ReportSheet";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatCount } from "@/lib/formatters/numberFormatting";
import { HIP4_CATEGORIES, HIP4_PROTOCOL, type Hip4Category, type Hip4ListedMarket, type Hip4Markets, type Hip4MarketsAwaiting, type Hip4ScheduleDay } from "@/services/hip4";
import { createSourceList, readNote, ReportFigure, ReportWaiting } from "../../../perpetuals/shared/report-parts";
import { fitColumns, track, type FitColumn } from "../../../hip3/shared/fitColumns";
import { priceText } from "../../deployer/labels";
import { deployerLabel } from "../../shared/DeployerName";
import { MarketTitle } from "../../shared/MarketCell";
import { categoryText, closesText, collateralText, contractsText } from "../../shared/labels";
import { spanText } from "../../settled/labels";
import { collateralCell, contractsCell } from "../cells";
import { closingDayRows, ladderRows, type LadderRow } from "../charts-model";
import { oldestReadAt, scheduleCategories, shownPrice } from "../model";
import { assetText, betweenText, pickLadder } from "../odds";
import { LadderChart } from "../panels/OddsPanel";
import { CategoryKeys, ScheduleBars } from "../panels/SchedulePanel";
import { buildHip4MarketsReport, REPORT_ANCHORS, TOP_ROWS, type Hip4MarketsChapterId } from "./model";

type AwaitingRow = Hip4MarketsAwaiting["rows"][number];
type Ranked = Hip4ListedMarket & { rank: number };
interface Count {
  name: string;
  markets: number;
}

const chapterNote = (text: string, sources: readonly number[]) => `${text} Source${sources.length > 1 ? "s" : ""} ${sources.join(" and ")}.`.trim();

/**
 * A table on paper, its columns fitted to the width of the sheet. Drawn once that width is known: drawn before, the table
 * of the kit folds a column of the unfitted set and keeps it folded after the fit.
 */
function Fitted<T>({ caption, columns, rows, rowId, rowHeight = 30 }: { caption: string; columns: ReadonlyArray<FitColumn<T>>; rows: readonly T[]; rowId: (row: T) => string; rowHeight?: 30 | 38 }) {
  const [boxRef, boxWidth] = useMeasuredWidth<HTMLDivElement>();
  return (
    <div ref={boxRef} className="min-w-0">
      {boxWidth > 0 && <DataTable caption={caption} columns={fitColumns(columns, boxWidth)} rows={rows} rowId={rowId} rowHeight={rowHeight} />}
    </div>
  );
}

const countColumns = (header: string): Array<FitColumn<Count>> => [
  { id: "name", header, width: track(120, true), need: 120, fold: 0, cell: (row) => row.name },
  { id: "markets", header: "Markets open", width: track(96), need: 96, fold: 0, numeric: true, cell: (row) => formatCount(row.markets) },
];

/** The room each category's heading needs: all of them fit a phone's sheet, so the counts of a day add up to its total. */
const CATEGORY_NEED: Readonly<Record<Hip4Category, number>> = { sports: 44, price: 36, recurring: 56, economy: 54, other: 36 };

const dayColumns = (days: readonly Hip4ScheduleDay[]): Array<FitColumn<Hip4ScheduleDay>> => [
  { id: "day", header: "UTC day", width: track(48, true), need: 48, fold: 0, cell: (row) => <span className="mono">{formatUtcDay(row.at)}</span> },
  ...scheduleCategories(days).map((category, index): FitColumn<Hip4ScheduleDay> => ({
    id: category,
    header: categoryText(category),
    width: track(CATEGORY_NEED[category]),
    need: CATEGORY_NEED[category],
    fold: index + 1,
    numeric: true,
    cell: (row) => formatCount(row.byCategory[category] ?? 0),
  })),
  { id: "all", header: "All", width: track(28), need: 28, fold: 0, numeric: true, cell: (row) => formatCount(row.total) },
];

/** The USDC locked in the markets of a day, "at least" when some of them have no figure. A back from before the field has no column. */
function collateralColumn(days: readonly Hip4ScheduleDay[]): Array<FitColumn<Hip4ScheduleDay>> {
  const { rows, hasCollateral } = closingDayRows(days);
  if (!hasCollateral) return [];
  const byDay = new Map(rows.map((row) => [row.at, row]));
  const text = (at: number, markets: number) => {
    const row = byDay.get(at);
    if (markets === 0) return collateralText(0);
    return !row || row.usdc === null ? "not read" : `${row.part ? "≥ " : ""}${collateralText(row.usdc)}`;
  };
  return [{ id: "usdc", header: "USDC", width: track(76), need: 76, fold: days.length, numeric: true, cell: (row) => text(row.at, row.total) }];
}

/** The ladders close within weeks of the read: their dates are written without the year, which a phone's sheet has no room for. */
const ladderColumns: Array<FitColumn<LadderRow>> = [
  { id: "ladder", header: "Ladder", width: "minmax(0,1fr)", need: 104, fold: 0, cell: (row) => `${assetText(row.asset)} · ${deployerLabel(row.deployer)}` },
  { id: "closes", header: "Closes, UTC", width: track(96), need: 96, fold: 1, numeric: true, cell: (row) => closesText(row.closesAt, null) },
  { id: "even", header: "Even odds", width: track(80), need: 80, fold: 0, numeric: true, cell: (row) => (row.even === null ? "none" : betweenText(row.even)) },
  { id: "contracts", header: "Contracts", width: track(72), need: 72, fold: 2, numeric: true, cell: (row) => (row.contracts === null ? "not read" : contractsText(row.contracts)) },
];

/** The last price on paper: the figure and, under it, the outcome it priced; words where there is none. */
function ReportPrice({ row }: { row: Hip4ListedMarket }) {
  const value = shownPrice(row);
  if (value === null) return row.status === "awaiting" ? "after closing" : "no price";
  const { outcomeName } = row.price;
  return (
    // The box takes the column's width and never sets it: a long outcome name is cut, never the figure.
    <span className="flex w-full min-w-0 flex-col items-end [contain:inline-size]" title={outcomeName ?? undefined}>
      <span className="leading-4">{priceText(value)}</span>
      {outcomeName !== null && <span className="max-w-full truncate font-sans text-[12px] leading-4 text-text-secondary">{outcomeName}</span>}
    </span>
  );
}

const topColumns = (readAt: number | null): Array<FitColumn<Ranked>> => [
  { id: "rank", header: "#", width: track(24), need: 24, fold: 0, numeric: true, cell: (row) => formatCount(row.rank) },
  { id: "market", header: "Market", width: "minmax(0,1fr)", need: 170, fold: 0, cell: (row) => <MarketTitle row={row} /> },
  { id: "contracts", header: "Contracts", width: track(72), need: 72, fold: 0, numeric: true, cell: (row) => contractsCell(row) },
  { id: "collateral", header: "Collateral", width: track(72), need: 72, fold: 2, numeric: true, cell: (row) => collateralCell(row) },
  { id: "price", header: "Last price", width: track(132), need: 132, fold: 1, numeric: true, cell: (row) => <ReportPrice row={row} /> },
  { id: "closes", header: "Closes, UTC", width: track(96), need: 96, fold: 3, numeric: true, cell: (row) => (row.closesAt === null ? "no time" : closesText(row.closesAt, readAt)) },
];

const awaitingColumns = (readAt: number | null): Array<FitColumn<AwaitingRow>> => [
  { id: "market", header: "Market", width: "minmax(0,1fr)", need: 160, fold: 0, cell: (row) => <MarketTitle row={row} /> },
  { id: "closed", header: "Closed, UTC", width: track(96), need: 96, fold: 1, numeric: true, cell: (row) => (row.closesAt === null ? "no time" : closesText(row.closesAt, readAt)) },
  { id: "waiting", header: "Waiting", width: track(64), need: 64, fold: 0, numeric: true, cell: (row) => spanText(row.delayMs) },
];

/**
 * The Report of the HIP-4 Markets tab: the page written on paper, from the answer with no filter. It is about every open
 * market, so the filters of the list play no part in it.
 */
export function Hip4MarketsReport({ answer, onRetry }: { answer: Hip4Markets; onRetry: () => void }) {
  const model = useMemo(() => buildHip4MarketsReport(answer), [answer]);
  const readAt = oldestReadAt(answer);
  if (model === null || readAt === null) return <ReportWaiting failed={false} onRetry={onRetry} loadingText="No open market to report" />;

  const table = answer.table.data;
  const schedule = answer.schedule.data;
  const awaiting = answer.awaiting.data;

  const sources = createSourceList();
  const listSource = () => sources.cite("list", `Hyperliquid, registry of deployers and open outcome markets with their 24 hour volumes, read through Liquid Terminal${readNote(answer.asOf.marketsAt)}.`);
  const tradeSource = () => sources.cite("trades", `Hyperliquid, trades of the outcome markets received by Liquid Terminal's feed${readNote(answer.table.readAt)}.`);

  let count = 0;
  const tableLabel = () => `Table ${++count}`;

  const figure =
    schedule && schedule.days.length > 0 ? (
      <ReportFigure
        label="Figure 1"
        caption={`Live markets by UTC day of their closing time, the next ${formatCount(schedule.days.length)} days`}
        note={chapterNote("The first day counts from the read. Markets that close later or write no closing time are not drawn.", [listSource()])}
      >
        <ScheduleBars days={schedule.days} label="Live markets by UTC day of their closing time" />
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[12px] leading-4 text-text-secondary">
          <CategoryKeys categories={scheduleCategories(schedule.days)} />
        </div>
      </ReportFigure>
    ) : undefined;

  const bodies: Record<Hip4MarketsChapterId, () => ReactNode> = {
    markets: () => {
      if (!table) return undefined;
      const { category, deployer } = table.counts;
      const categories: Count[] = HIP4_CATEGORIES.map((name) => ({ name: categoryText(name), markets: category.values[name] ?? 0 })).filter((row, index) => row.markets > 0 || HIP4_CATEGORIES[index] !== "other");
      const deployers: Count[] = Object.entries(deployer.values)
        .sort(([a], [b]) => Number(a === HIP4_PROTOCOL) - Number(b === HIP4_PROTOCOL))
        .map(([name, markets]) => ({ name: deployerLabel(name), markets }));
      const cited = [listSource()];
      return (
        <div className="space-y-8">
          <ReportFigure label={tableLabel()} caption="Open markets by category" note={chapterNote("The category is the one of the market's template.", cited)}>
            <Fitted caption="Open markets by category" columns={countColumns("Category")} rows={categories} rowId={(row) => row.name} />
          </ReportFigure>
          <ReportFigure label={tableLabel()} caption="Open markets by deployer" note={chapterNote("Protocol: the markets with no deployer in the registry.", cited)}>
            <Fitted caption="Open markets by deployer" columns={countColumns("Deployer")} rows={deployers} rowId={(row) => row.name} />
          </ReportFigure>
        </div>
      );
    },
    closing: () => {
      if (!schedule || schedule.days.length === 0) return undefined;
      return (
        <ReportFigure label={tableLabel()} caption="Live markets closing on each UTC day, by category" note={chapterNote("The first day counts from the read. USDC: the collateral locked in the day's markets, by our method (≥: some of its markets have no figure).", [listSource()])}>
          <Fitted caption="Live markets closing per UTC day" columns={[...dayColumns(schedule.days), ...collateralColumn(schedule.days)]} rows={schedule.days} rowId={(row) => String(row.at)} />
        </ReportFigure>
      );
    },
    odds: () => {
      const ladders = answer.odds.data?.rows ?? [];
      const ladder = pickLadder(ladders, null, null);
      if (!ladder) return undefined;
      const cited = [listSource()];
      return (
        <div className="space-y-8">
          <ReportFigure label="Figure 2" caption="Odds of ending above each strike" note={chapterNote("The line joins the strikes that agree; an open dot does not agree with the others.", cited)}>
            <LadderChart ladder={ladder} />
          </ReportFigure>
          <ReportFigure label={tableLabel()} caption="Every price ladder, the next to close first" note={chapterNote("Even odds: the price the quotes give as likely above as below. Contracts over 24 hours.", cited)}>
            <Fitted caption="Price ladders" columns={ladderColumns} rows={ladderRows(ladders)} rowId={(row) => row.id} />
          </ReportFigure>
        </div>
      );
    },
    traded: () => {
      if (!table) return undefined;
      const rows: Ranked[] = table.rows.slice(0, TOP_ROWS).map((row, index) => ({ ...row, rank: index + 1 }));
      return (
        <ReportFigure label={tableLabel()} caption={`The ${formatCount(rows.length)} markets with the most contracts in 24 hours`} note={chapterNote("Ranked by contracts, never by title.", [listSource(), tradeSource()])}>
          <Fitted caption="Markets with the most contracts" columns={topColumns(answer.table.readAt)} rows={rows} rowId={(row) => `${row.kind}-${row.id}`} rowHeight={38} />
        </ReportFigure>
      );
    },
    awaiting: () => {
      if (!awaiting || awaiting.rows.length === 0) return undefined;
      return (
        <ReportFigure
          label={tableLabel()}
          caption={awaiting.total > awaiting.rows.length ? `The ${formatCount(awaiting.rows.length)} markets waiting the longest` : "Markets awaiting their result"}
          note={chapterNote("Waiting: from the closing time to the read.", [listSource()])}
        >
          <Fitted caption="Markets awaiting their result" columns={awaitingColumns(answer.awaiting.readAt)} rows={awaiting.rows} rowId={(row) => `${row.kind}-${row.id}`} rowHeight={38} />
        </ReportFigure>
      );
    },
  };

  // The chapters are drawn in order, so the tables and the sources are numbered as they are met.
  const drawn = model.chapters.map((chapter) => ({ chapter, body: bodies[chapter.id]() }));

  return (
    <PageSection className="space-y-0">
      <ReportSheet kicker="HIP-4 · Markets" title={model.title} deck={model.deck} readAt={new Date(readAt)} findings={model.findings} figure={figure} sources={sources.list()}>
        {drawn.map(({ chapter, body }, index) => (
          <ReportChapter key={chapter.id} id={REPORT_ANCHORS[chapter.id]} n={index + 1} subject={chapter.subject} title={chapter.title} figure={body}>
            <p>{chapter.text}</p>
          </ReportChapter>
        ))}
        <section id={REPORT_ANCHORS.method} aria-label="Method" className="mt-10 grid scroll-mt-24 grid-cols-[56px_minmax(0,1fr)] gap-x-10 border-t-2 border-text-primary pt-5 max-[900px]:grid-cols-1">
          <h3 className="col-start-2 mb-1 text-[15px] font-semibold leading-6 max-[900px]:col-start-1">Method</h3>
          <div className="col-start-2 max-w-[72ch] space-y-3 text-[14px] leading-[22px] text-text-secondary max-[900px]:col-start-1">
            {model.method.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </div>
        </section>
      </ReportSheet>
    </PageSection>
  );
}
