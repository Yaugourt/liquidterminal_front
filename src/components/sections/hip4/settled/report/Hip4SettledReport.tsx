"use client";

import { useMemo, type ReactNode } from "react";
import { PageSection } from "@/components/common";
import { DataTable } from "@/components/socle/DataTable";
import { ReportChapter, ReportSheet } from "@/components/socle/ReportSheet";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { Calibration } from "@/services/hip4/calibration";
import { HIP4_RESULT_KINDS, type Hip4AwaitingRow, type Hip4Settled, type Hip4SettledDay } from "@/services/hip4";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { createSourceList, readNote, ReportFigure, ReportWaiting } from "../../../perpetuals/shared/report-parts";
import { fitColumns, track, type FitColumn } from "../../../hip3/shared/fitColumns";
import { MarketTitle } from "../../shared/MarketCell";
import { closesText } from "../../shared/labels";
import { KIND_TEXT, spanText } from "../labels";
import { dayTotal, oldestReadAt, rangeDays, recurringOnlyNote } from "../model";
import { delayCell, groupRows, GROUPING_HEADER, nameCell, shareText, type Grouping, type GroupRow } from "../panels/BreakdownPanel";
import { DayResultsBars, KindKeys } from "../panels/DaysPanel";
import { CALIBRATION_ANCHOR, CalibrationChapter, calibrationFinding, calibrationSource } from "./CalibrationChapter";
import { buildHip4SettledReport, REPORT_ANCHORS, type Hip4SettledChapterId } from "./model";

/** The days of the table of the second chapter, and the markets of the last one. */
const TABLE_DAYS = 7;
const AWAITING_ROWS = 10;

const chapterNote = (text: string, sources: readonly number[]) => `${text} Source${sources.length > 1 ? "s" : ""} ${sources.join(" and ")}.`.trim();

/** A table on paper, its columns fitted to the width of the sheet. */
function Fitted<T>({ caption, columns, rows, rowId, rowHeight = 30 }: { caption: string; columns: ReadonlyArray<FitColumn<T>>; rows: readonly T[]; rowId: (row: T) => string; rowHeight?: 30 | 38 }) {
  const [boxRef, boxWidth] = useMeasuredWidth<HTMLDivElement>();
  return (
    <div ref={boxRef} className="min-w-0">
      <DataTable caption={caption} columns={fitColumns(columns, boxWidth)} rows={rows} rowId={rowId} rowHeight={rowHeight} />
    </div>
  );
}

function groupColumns(grouping: Grouping, total: number): Array<FitColumn<GroupRow>> {
  const list: Array<FitColumn<GroupRow> | false> = [
    { id: "name", header: GROUPING_HEADER[grouping], width: track(72, true), need: 72, fold: 0, cell: nameCell },
    { id: "results", header: "Results", width: track(56), need: 56, fold: 0, numeric: true, cell: (row) => formatCount(row.results) },
    { id: "share", header: "Share", width: track(48), need: 48, fold: 4, numeric: true, cell: (row) => shareText(row.results, total) },
    grouping !== "detail" && { id: "yes", header: KIND_TEXT.yes, width: track(36), need: 36, fold: 0, numeric: true, cell: (row) => formatCount(row.yes) },
    grouping !== "detail" && { id: "no", header: KIND_TEXT.no, width: track(36), need: 36, fold: 0, numeric: true, cell: (row) => formatCount(row.no) },
    grouping !== "detail" && { id: "fraction", header: KIND_TEXT.fraction, width: track(60), need: 60, fold: 3, numeric: true, cell: (row) => formatCount(row.fraction) },
    { id: "delay", header: "Delay", width: track(64), need: 64, fold: 2, numeric: true, cell: (row) => delayCell(row) },
  ];
  return list.filter((column): column is FitColumn<GroupRow> => column !== false);
}

/** A count of a day; none held on a day not followed whole is not a zero. */
const dayCount = (row: Hip4SettledDay, value: number) =>
  row.partial && dayTotal(row) === 0 ? <NoData reason="This day was not followed whole, and no result of it is held" /> : formatCount(value);

const DAY_COLUMNS: Array<FitColumn<Hip4SettledDay>> = [
  { id: "day", header: "Day", width: track(72, true), need: 72, fold: 0, cell: (row) => <span className="mono">{`${formatUtcDay(row.at)}${row.partial ? " *" : ""}`}</span> },
  ...HIP4_RESULT_KINDS.map((kind): FitColumn<Hip4SettledDay> => ({ id: kind, header: KIND_TEXT[kind], width: track(52), need: 52, fold: kind === "fraction" ? 1 : 0, numeric: true, cell: (row) => dayCount(row, row[kind]) })),
  { id: "all", header: "All", width: track(44), need: 44, fold: 0, numeric: true, cell: (row) => dayCount(row, dayTotal(row)) },
];

const awaitingColumns = (readAt: number | null): Array<FitColumn<Hip4AwaitingRow>> => [
  { id: "market", header: "Market", width: "minmax(0,1fr)", need: 160, fold: 0, cell: (row) => <MarketTitle row={row} /> },
  { id: "closed", header: "Closed, UTC", width: track(96), need: 96, fold: 1, numeric: true, cell: (row) => (row.closesAt === null ? "" : closesText(row.closesAt, readAt)) },
  { id: "waiting", header: "Waiting", width: track(64), need: 64, fold: 0, numeric: true, cell: (row) => spanText(row.waitMs) },
];

interface Fact {
  label: string;
  value: string;
}
const FACT_COLUMNS: Array<FitColumn<Fact>> = [
  { id: "label", header: "Figure", width: track(160, true), need: 160, fold: 0, cell: (row) => row.label },
  { id: "value", header: "Value", width: track(80), need: 80, fold: 0, numeric: true, cell: (row) => row.value },
];

/**
 * The Report of the HIP-4 Settled tab: the page written on paper, from the answer the screen already holds. It is about
 * every result held, so the filters of the list play no part in it.
 */
export function Hip4SettledReport({ answer, calibration, onRetry }: { answer: Hip4Settled; calibration: Calibration | null; onRetry: () => void }) {
  const model = useMemo(() => buildHip4SettledReport(answer), [answer]);
  const readAt = oldestReadAt(answer);
  if (model === null || readAt === null) return <ReportWaiting failed={false} onRetry={onRetry} loadingText="No settled result to report" />;

  const glance = answer.glance.data;
  const days = answer.days.data;
  const breakdown = answer.breakdown.data;
  const awaiting = answer.awaiting.data;

  const sources = createSourceList();
  const chainSource = () => sources.cite("chain", `Hyperliquid, outcome markets and their settlements, followed by Liquid Terminal${readNote(answer.glance.readAt)}.`);
  const historySource = () => sources.cite("history", `HypeDexer, history of the settled recurring markets with their instants and prices, read through Liquid Terminal${readNote(answer.glance.readAt)}.`);
  const listSource = () => sources.cite("list", `Hyperliquid, registry of deployers and open outcome markets, read through Liquid Terminal${readNote(answer.asOf.marketsAt)}.`);

  let table = 0;
  const tableLabel = () => `Table ${++table}`;

  const chartDays = days ? rangeDays(days.points, "30d") : [];
  const recurringOnly = glance && chartDays.length > 0 ? recurringOnlyNote(glance, chartDays[0].at, answer.days.readAt) : null;
  const figure =
    chartDays.length > 0 ? (
      <ReportFigure
        label="Figure 1"
        caption={`Results per UTC day, the last ${formatCount(chartDays.length)} days`}
        note={chapterNote(`${recurringOnly ? `${recurringOnly}. ` : ""}${chartDays.some((day) => day.partial) ? "Hatched: a day not followed whole. " : ""}The last day is the day of the read.`, [chainSource(), historySource()])}
      >
        <DayResultsBars points={chartDays} label="Results per UTC day, by what they settled to" />
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[12px] leading-4 text-text-secondary">
          <KindKeys />
        </div>
      </ReportFigure>
    ) : undefined;

  const bodies: Record<Hip4SettledChapterId, () => ReactNode> = {
    results: () => {
      if (!breakdown) return undefined;
      const cited = [chainSource(), historySource()];
      return (
        <div className="space-y-8">
          {(["category", "deployer"] as const).map((grouping) => {
            const rows = groupRows(breakdown, grouping);
            const total = rows.reduce((sum, row) => sum + row.results, 0);
            return (
              <ReportFigure key={grouping} label={tableLabel()} caption={`Results by ${grouping}`} note={chapterNote("Delay: the median of the results of the group that have one.", cited)}>
                <Fitted caption={`Results by ${grouping}`} columns={groupColumns(grouping, total)} rows={rows} rowId={(row) => row.id} rowHeight={38} />
              </ReportFigure>
            );
          })}
        </div>
      );
    },
    days: () => {
      if (!days || days.points.length === 0) return undefined;
      const rows = days.points.slice(-TABLE_DAYS);
      return (
        <ReportFigure label={tableLabel()} caption={`Results of the last ${formatCount(rows.length)} UTC days`} note={chapterNote(`The last day is the day of the read.${rows.some((row) => row.partial) ? " * A day not followed whole." : ""}`, [chainSource(), historySource()])}>
          <Fitted caption="Results per UTC day" columns={DAY_COLUMNS} rows={rows} rowId={(row) => String(row.at)} />
        </ReportFigure>
      );
    },
    delay: () => {
      if (!glance) return undefined;
      const facts: Fact[] = [
        { label: "Results with a delay", value: formatCount(glance.delay.of) },
        ...(glance.delay.medianMs === null ? [] : [{ label: "Median delay", value: spanText(glance.delay.medianMs) }]),
        ...(glance.delay.maxMs === null ? [] : [{ label: "Longest delay", value: spanText(glance.delay.maxMs) }]),
        { label: "Results timed to the second", value: formatCount(glance.bySource.provider) },
        { label: "Results only detected", value: formatCount(glance.bySource.detected) },
      ];
      return (
        <ReportFigure label={tableLabel()} caption="Instants and delays" note={chapterNote("", [chainSource(), historySource()])}>
          <Fitted caption="Instants and delays" columns={FACT_COLUMNS} rows={facts} rowId={(row) => row.label} />
        </ReportFigure>
      );
    },
    awaiting: () => {
      if (!awaiting || awaiting.rows.length === 0) return undefined;
      const rows = awaiting.rows.slice(0, AWAITING_ROWS);
      return (
        <ReportFigure
          label={tableLabel()}
          caption={awaiting.total > rows.length ? `The ${formatCount(rows.length)} markets waiting the longest` : "Markets awaiting their result"}
          note={chapterNote("A title is shown as Hyperliquid gives it.", [listSource()])}
        >
          <Fitted caption="Markets awaiting their result" columns={awaitingColumns(answer.awaiting.readAt)} rows={rows} rowId={(row) => `${row.kind}-${row.id}`} rowHeight={38} />
        </ReportFigure>
      );
    },
  };

  // The chapters are drawn in order, so the tables and the sources are numbered as they are met.
  const drawn = model.chapters.map((chapter) => ({ chapter, figure: bodies[chapter.id]() }));
  // The odds against the results: a chapter only when a band of odds holds enough questions.
  const finding = calibrationFinding(calibration);
  const odds = calibration && finding ? { calibration, source: sources.cite("odds", calibrationSource(calibration)), table: ++table } : null;
  const findings = odds && finding ? [...model.findings, { id: CALIBRATION_ANCHOR, text: finding }] : model.findings;

  return (
    <PageSection className="space-y-0">
      <ReportSheet kicker="HIP-4 · Settled" title={model.title} deck={model.deck} readAt={new Date(readAt)} findings={findings} figure={figure} sources={sources.list()}>
        {drawn.map(({ chapter, figure: body }, index) => (
          <ReportChapter key={chapter.id} id={REPORT_ANCHORS[chapter.id]} n={index + 1} subject={chapter.subject} title={chapter.title} figure={body}>
            <p>{chapter.text}</p>
          </ReportChapter>
        ))}
        {odds && <CalibrationChapter calibration={odds.calibration} source={odds.source} n={drawn.length + 1} table={odds.table} />}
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
