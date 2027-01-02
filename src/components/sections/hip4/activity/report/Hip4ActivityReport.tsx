"use client";

import { useMemo, type ReactNode } from "react";
import { PageSection } from "@/components/common";
import { DataTable } from "@/components/socle/DataTable";
import { RankBar } from "@/components/socle/RankBar";
import { ReportChapter, ReportSheet } from "@/components/socle/ReportSheet";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatCount, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { Hip4Activity, Hip4ActivityDay, Hip4ActivityHistory, Hip4ActivitySizes, Hip4ActivityStep, Hip4HourOfDay, Hip4SizeClass, Hip4TradedMarket } from "@/services/hip4";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { createSourceList, readNote, ReportFigure, ReportWaiting } from "../../../perpetuals/shared/report-parts";
import { COLUMN_GAP, fitColumns, track, type FitColumn } from "../../../hip3/shared/fitColumns";
import { columnEmpty } from "../../deployers/model";
import { pctText } from "../../../hip3/shared/labels";
import { DeployerName } from "../../shared/DeployerName";
import { contractsText } from "../../shared/labels";
import { MarketTitle } from "../../shared/MarketCell";
import { hourText, MEASURES, sizeText, WHY } from "../labels";
import { dayBefore, daySlots, oldestReadAt, partOf, sizeClassId } from "../model";
import { UsersSplit } from "../panels/UsersSplit";
import { whereRows, type Grouping, type WhereRow } from "../panels/WherePanel";
import { buildHip4ActivityReport, REPORT_ANCHORS, windowSums, type Hip4ActivityChapterId } from "./model";

/** The days of Figure 1, and those of the table under the first chapter. */
const FIGURE_DAYS = 14;
const TABLE_DAYS = 7;

const chapterNote = (text: string, sources: readonly number[]) => `${text} Source${sources.length > 1 ? "s" : ""} ${sources.join(" and ")}.`.trim();

/** A table on paper, its columns fitted to the width of the sheet. */
function Fitted<T>({ caption, columns, rows, rowId }: { caption: string; columns: ReadonlyArray<FitColumn<T>>; rows: readonly T[]; rowId: (row: T) => string }) {
  const [boxRef, boxWidth] = useMeasuredWidth<HTMLDivElement>();
  return (
    <div ref={boxRef} className="min-w-0">
      <DataTable caption={caption} columns={fitColumns(columns, boxWidth)} rows={rows} rowId={rowId} rowHeight={30} />
    </div>
  );
}

const [FILLS, BUY, FEES, USERS] = MEASURES;

/** A line of the days table: a day, or the window's sums, where the users are not a figure. */
interface DayRow {
  id: string;
  label: string;
  fills: number;
  buy: number;
  fees: number;
  users: number | null;
}

const dayRow = (point: Hip4ActivityDay, label = formatUtcDay(point.at)): DayRow => ({ id: `${label}-${point.at}`, label, fills: point.fills, buy: point.buyNotionalUsdc, fees: point.feesUsdc, users: point.users });

const DAY_COLUMNS: Array<FitColumn<DayRow>> = [
  { id: "day", header: "Day", width: track(56, true), need: 56, fold: 0, cell: (row) => <span className="mono">{row.label}</span> },
  { id: "fills", header: "Fills", width: track(64), need: 64, fold: 0, numeric: true, cell: (row) => FILLS.text(row.fills) },
  { id: "buy", header: "Notional", width: track(68), need: 68, fold: 0, numeric: true, cell: (row) => BUY.text(row.buy) },
  { id: "fees", header: "Fees", width: track(60), need: 60, fold: 1, numeric: true, cell: (row) => FEES.text(row.fees) },
  { id: "users", header: "Users", width: track(52), need: 52, fold: 0, numeric: true, cell: (row) => (row.users === null ? <NoData reason="Distinct users are never added across days" /> : USERS.text(row.users)) },
];

/** The two days of the latest steps, the latest first, three at most. */
const stepRows = (steps: readonly Hip4ActivityStep[]): DayRow[] =>
  [...steps]
    .sort((a, b) => b.at - a.at)
    .slice(0, 3)
    .flatMap((step) => [dayRow({ ...step.before, at: dayBefore(step.at) }), dayRow({ ...step.on, at: step.at })]);

function whereColumns(grouping: Grouping, rows: readonly WhereRow[]): Array<FitColumn<WhereRow>> {
  const list: Array<FitColumn<WhereRow> | false> = [
    {
      id: "name",
      header: grouping === "category" ? "Category" : "Deployer",
      width: track(92, true),
      need: 92,
      fold: 0,
      cell: (row) => ("deployer" in row ? <DeployerName deployer={row.deployer} listed={row.inRegistry} /> : row.name),
    },
    columnEmpty(rows, (row) => row.marketsTraded)
      ? { id: "open", header: "Open markets", width: track(88), need: 88, fold: 0, numeric: true, cell: (row) => formatCount(row.marketsOpen) }
      : { id: "traded", header: "Traded", width: track(80), need: 80, fold: 1, numeric: true, cell: (row) => (row.marketsTraded === null ? <NoData reason={WHY.traded.reason} /> : `${formatCount(row.marketsTraded)} of ${formatCount(row.marketsOpen)}`) },
    !columnEmpty(rows, (row) => row.contracts24h) && { id: "contracts", header: "Contracts", width: track(72), need: 72, fold: 0, numeric: true, cell: (row) => (row.contracts24h === null ? <NoData reason={WHY.contracts.reason} /> : contractsText(row.contracts24h)) },
    !columnEmpty(rows, (row) => row.shareOfContracts) && { id: "share", header: "Share", width: track(52), need: 52, fold: 0, numeric: true, cell: (row) => (row.shareOfContracts === null ? <NoData reason={WHY.share.reason} /> : pctText(row.shareOfContracts)) },
  ];
  return list.filter((column): column is FitColumn<WhereRow> => column !== false);
}

/** Under this width of its box the share sits under the contracts, so the title keeps the room for its two lines. */
const NARROW = 540;

/** The room the titles have: what the sheet leaves once the figures beside them have theirs. */
const titleRoom = (boxWidth: number, figures: readonly number[]) => Math.max(160, Math.floor(boxWidth) - figures.reduce((sum, need) => sum + need + COLUMN_GAP, 0));

function marketColumns(boxWidth: number): Array<FitColumn<Hip4TradedMarket>> {
  const narrow = boxWidth > 0 && boxWidth < NARROW;
  const room = titleRoom(boxWidth, narrow ? [68] : [72, 52]);
  const contracts = (row: Hip4TradedMarket) => (row.contracts24h === null ? <NoData reason={WHY.contracts.reason} /> : contractsText(row.contracts24h));
  const share = (row: Hip4TradedMarket) => (row.shareOfContracts === null ? <NoData reason={WHY.share.reason} /> : pctText(row.shareOfContracts));
  // On a narrow screen a column is as wide as its longest text: the title does not count there, so it takes its two lines
  // instead of pushing the figures off the sheet.
  const market: FitColumn<Hip4TradedMarket> = { id: "market", header: "Market", width: track(room, true), need: 160, fold: 0, cell: (row) => <span className="block w-full min-w-0 [contain:inline-size]"><MarketTitle row={row} /></span> };
  return narrow
    ? [
        market,
        {
          id: "contracts",
          header: "Contracts",
          width: track(68),
          need: 68,
          fold: 0,
          numeric: true,
          cell: (row) => (
            <span className="flex flex-col items-end leading-[18px]">
              <span>{contracts(row)}</span>
              <span className="text-[12px] text-text-secondary">{share(row)}</span>
            </span>
          ),
        },
      ]
    : [market, { id: "contracts", header: "Contracts", width: track(72), need: 72, fold: 0, numeric: true, cell: contracts }, { id: "share", header: "Share", width: track(52), need: 52, fold: 0, numeric: true, cell: share }];
}

/** The most traded markets on paper: their titles whole, on two lines at most. */
function MarketsTable({ rows }: { rows: readonly Hip4TradedMarket[] }) {
  const [boxRef, boxWidth] = useMeasuredWidth<HTMLDivElement>();
  return (
    <div ref={boxRef} className="min-w-0">
      <DataTable caption="Most traded markets" columns={fitColumns(marketColumns(boxWidth), boxWidth)} rows={rows} rowId={(row) => `${row.kind}-${row.id}`} rowHeight={38} />
    </div>
  );
}

const HOUR_COLUMNS: Array<FitColumn<Hip4HourOfDay>> = [
  { id: "hour", header: "Hour", width: track(48, true), need: 48, fold: 0, cell: (row) => <span className="mono">{hourText(row.hour)}</span> },
  { id: "mean", header: "Mean fills", width: track(84), need: 84, fold: 0, numeric: true, cell: (row) => FILLS.text(row.mean.fills) },
  { id: "low", header: "Lowest day", width: track(84), need: 84, fold: 0, numeric: true, cell: (row) => FILLS.text(row.low.fills) },
  { id: "high", header: "Highest day", width: track(88), need: 88, fold: 0, numeric: true, cell: (row) => FILLS.text(row.high.fills) },
];

function sizeColumns(data: Hip4ActivitySizes): Array<FitColumn<Hip4SizeClass>> {
  const share = (value: number | null) => (value === null ? <NoData reason={WHY.share.reason} /> : pctText(value));
  return [
    { id: "size", header: "Size", width: track(104, true), need: 104, fold: 0, cell: (row) => <span className="mono">{sizeText(row)}</span> },
    { id: "fills", header: "Fills", width: track(60), need: 60, fold: 0, numeric: true, cell: (row) => share(partOf(row.fills, data.fills)) },
    { id: "contracts", header: "Contracts", width: track(72), need: 72, fold: 0, numeric: true, cell: (row) => share(partOf(row.contracts, data.contracts)) },
    { id: "usdc", header: "USDC", width: track(60), need: 60, fold: 0, numeric: true, cell: (row) => share(partOf(row.notionalUsdc, data.notionalUsdc)) },
  ];
}

/** The fills of the last complete days, one bar a day. */
function DaysFigure({ points }: { points: readonly Hip4ActivityDay[] }) {
  return (
    <RankBar
      caption="Fills per complete UTC day"
      head={["Day", "", "Fills"]}
      max={Math.max(...points.map((point) => point.fills), 1)}
      rows={points.map((point) => ({ id: String(point.at), label: <span className="mono">{formatUtcDay(point.at)}</span>, segments: [{ value: point.fills, tone: "hip3" as const }], value: FILLS.text(point.fills) }))}
    />
  );
}

/**
 * The Report of the HIP-4 Activity tab: the page written on paper, from the answers the screen already holds (no other
 * read, and no live list). A title, the findings, the fills of the last fourteen days beside them, then one chapter per
 * block that was read, the method and the numbered sources.
 */
export function Hip4ActivityReport({ activity, history, onRetry }: { activity: Hip4Activity | null; history: Hip4ActivityHistory | null; onRetry: () => void }) {
  const model = useMemo(() => buildHip4ActivityReport(activity, history), [activity, history]);
  const readAt = oldestReadAt(activity, history);
  if (model.chapters.length === 0 || readAt === null) return <ReportWaiting failed={false} onRetry={onRetry} loadingText="No activity to report" />;

  const glance = activity?.glance.data ?? null;
  const days = history?.days.data ?? null;
  const where = activity?.where.data ?? null;
  const traded = activity?.mostTraded.data?.rows.slice(0, 10) ?? [];
  const month = history?.hours.data?.month ?? null;
  const sizes = activity?.sizes.data ?? null;

  const sources = createSourceList();
  const seriesSource = () => sources.cite("series", `HypeDexer, daily and hourly series of the outcome fills, read through Liquid Terminal${readNote(history?.days.readAt ?? activity?.glance.readAt)}.`);
  const liveSource = () => sources.cite("live", `HypeDexer, live trade feed, counted by Liquid Terminal${readNote(activity?.sizes.readAt)}.`);
  const listSource = () => sources.cite("list", `Hyperliquid, registry of deployers and outcome markets, read through Liquid Terminal${readNote(activity?.asOf.marketsAt)}.`);
  const contextsSource = () => sources.cite("contexts", `Hyperliquid, 24 hour volume of each outcome, read through Liquid Terminal${readNote(activity?.asOf.contextsAt)}.`);

  let table = 0;
  const tableLabel = () => `Table ${++table}`;

  const recent = days?.points.slice(-FIGURE_DAYS) ?? [];
  const figure =
    recent.length > 0 ? (
      <ReportFigure label="Figure 1" caption={`Fills per day, the last ${formatCount(recent.length)} complete days`} note={chapterNote("Complete UTC days only.", [seriesSource()])}>
        <DaysFigure points={recent} />
      </ReportFigure>
    ) : undefined;

  const bodies: Record<Hip4ActivityChapterId, () => ReactNode> = {
    days: () => {
      if (!days || days.points.length === 0) return undefined;
      const rows = days.points.slice(-TABLE_DAYS).map((point) => dayRow(point));
      const sums = windowSums(glance, days);
      if (sums) rows.push({ id: "window", label: `${formatCount(sums.days)} days`, fills: sums.fills, buy: sums.buyNotionalUsdc, fees: sums.feesUsdc, users: null });
      return (
        <ReportFigure label={tableLabel()} caption={`The last ${formatCount(Math.min(TABLE_DAYS, days.points.length))} complete UTC days`} note={chapterNote("Notional and fees in USDC.", [seriesSource()])}>
          <Fitted caption="Fills, buy notional, fees and users per day" columns={DAY_COLUMNS} rows={rows} rowId={(row) => row.id} />
        </ReportFigure>
      );
    },
    steps: () =>
      days && days.steps.length > 0 ? (
        <ReportFigure label={tableLabel()} caption="The day before each step, and the day of it" note={chapterNote("Notional and fees in USDC.", [seriesSource()])}>
          <Fitted caption="The two days of each step" columns={DAY_COLUMNS} rows={stepRows(days.steps)} rowId={(row) => row.id} />
        </ReportFigure>
      ) : undefined,
    users: () => {
      if (!days || days.points.length === 0) return undefined;
      const slots = daySlots(days.points);
      return (
        <ReportFigure label="Figure 2" caption="Distinct users and fills per user, every complete day of the series" note={chapterNote("Each chart has its own scale, from zero. A dashed line is a day the fills step up.", [seriesSource()])}>
          <UsersSplit slots={slots} steps={days.steps} rangeText={`all ${formatCount(slots.length)} days`} />
        </ReportFigure>
      );
    },
    where: () => {
      if (!where) return undefined;
      const cited = [listSource(), contextsSource()];
      return (
        <div className="space-y-8">
          {(["category", "deployer"] as const).map((grouping) => (
            <ReportFigure key={grouping} label={tableLabel()} caption={`Contracts of the last 24 hours, by ${grouping}`} note={chapterNote("Traded: markets with a contract in 24 hours. Contracts are not dollars.", cited)}>
              <Fitted caption={`Contracts by ${grouping}`} columns={whereColumns(grouping, whereRows(where, grouping))} rows={whereRows(where, grouping)} rowId={(row) => row.id} />
            </ReportFigure>
          ))}
          {traded.length > 0 && (
            <ReportFigure label={tableLabel()} caption={`The ${formatCount(traded.length)} markets with the most contracts in 24 hours`} note={chapterNote("A title is shown as Hyperliquid gives it.", cited)}>
              <MarketsTable rows={traded} />
            </ReportFigure>
          )}
        </div>
      );
    },
    hours: () =>
      month ? (
        <ReportFigure label={tableLabel()} caption={`Fills by UTC hour, mean of ${formatCount(month.days)} complete days`} note={chapterNote("", [seriesSource()])}>
          <Fitted caption="Fills by UTC hour" columns={HOUR_COLUMNS} rows={month.hours} rowId={(row) => String(row.hour)} />
        </ReportFigure>
      ) : undefined,
    sizes: () =>
      sizes ? (
        <ReportFigure label={tableLabel()} caption="Shares of the fills, the contracts and the notional, by size" note={chapterNote(`Size in contracts. ${formatCount(sizes.fills)} fills, ${formatUsdFigure(sizes.notionalUsdc)} of notional.`, [liveSource()])}>
          <Fitted caption="Fill sizes" columns={sizeColumns(sizes)} rows={sizes.classes} rowId={sizeClassId} />
        </ReportFigure>
      ) : undefined,
  };

  // The chapters are drawn in order, so the tables and the sources are numbered as they are met.
  const drawn = model.chapters.map((chapter) => ({ chapter, figure: bodies[chapter.id]() }));

  return (
    <PageSection className="space-y-0">
      <ReportSheet kicker="HIP-4 · Activity" title={model.title} deck={model.deck} readAt={new Date(readAt)} findings={model.findings} figure={figure} sources={sources.list()}>
        {drawn.map(({ chapter, figure: body }, index) => (
          <div key={chapter.id}>
            {chapter.part && <h2 className="mt-12 text-[22px] font-semibold leading-7">{chapter.part}</h2>}
            <ReportChapter id={REPORT_ANCHORS[chapter.id]} n={index + 1} subject={chapter.subject} title={chapter.title} figure={body}>
              <p>{chapter.text}</p>
            </ReportChapter>
          </div>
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
