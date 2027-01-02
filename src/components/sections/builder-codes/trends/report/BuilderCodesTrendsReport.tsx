"use client";

import type { ReactNode } from "react";
import { PageSection } from "@/components/common";
import type { DataTableColumn } from "@/components/socle/DataTable";
import { ReportChapter, ReportSheet } from "@/components/socle/ReportSheet";
import type { BuilderCodesFeeSeries, BuilderCodesRateSeries, BuilderCodesRecentRow, BuilderCodesTrends, BuilderCodesTrendsRange, BuilderCodesWeek, Reasoned } from "@/services/builder-codes";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { createSourceList, readNote, ReportFigure, ReportTable, ReportWaiting } from "../../../perpetuals/shared/report-parts";
import { changeText, dateText, pctText } from "../../../hip3/shared/labels";
import { builderLabel } from "../../shared/BuilderCell";
import { fullCountText, reasonText, usdText, WINDOW_TEXT } from "../../shared/labels";
import { followedText, medianOf, oldestReadAt, overRange, sumOf } from "../model";
import { bpText, ratesView } from "../rates";
import { dayRows, type TrendsDayRow } from "../tables";
import { runningLine, weeksView, weekText } from "../panels/WeeksPanel";

const reasoned = (figure: Reasoned, text: (value: number) => string) => (figure.value === null ? <NoData reason={reasonText(figure.reason)} /> : text(figure.value));

/** At most this many days of a table on paper; the screen has the rest. */
const PAPER_DAYS = 10;

interface Chapter {
  id: string;
  subject: string;
  title: string;
  text: string;
  label: string;
  caption: string;
  note: string;
  figure: ReactNode;
}

/**
 * The Report of the Builder codes Trends tab: the same answer on paper (no second read). One chapter per block that was
 * read. Builder names are the data source's codes, in their own table cells, never in a sentence of ours. Days that were
 * not read are not in any figure, and the chapter says how many days its figures cover.
 */
export function BuilderCodesTrendsReport({ data, range, onRetry }: { data: BuilderCodesTrends; range: BuilderCodesTrendsRange; onRetry: () => void }) {
  const phone = useIsPhone();
  const readAt = oldestReadAt(data);
  if (readAt === null) return <ReportWaiting failed={false} onRetry={onRetry} loadingText="Nothing to report yet" />;

  const sources = createSourceList();
  const filesSource = () => sources.cite("files", `Hyperliquid's daily builder fill files, kept by Liquid Terminal one line per builder and day${readNote(data.asOf.historyAt)}.`);
  const statsSource = () => sources.cite("stats", `Data source, builder totals of the last 24 hours, 7 days and 30 days, read through Liquid Terminal${readNote(data.asOf.statsAt)}.`);
  const chapters: Chapter[] = [];
  const followed = followedText(data);
  let tables = 0;
  const label = () => `Table ${++tables}`;

  const recent = data.recent.data;
  if (recent) {
    const day = recent.rows.find((row) => row.window === "24h");
    const columns: DataTableColumn<BuilderCodesRecentRow>[] = [
      { id: "w", header: "Window", width: "minmax(0,1fr)", cell: (row) => WINDOW_TEXT[row.window] },
      { id: "f", header: "Builder fees", width: "minmax(96px,auto)", numeric: true, cell: (row) => usdText(row.builderFees) },
      { id: "c", header: "Change", width: "minmax(72px,auto)", numeric: true, cell: (row) => reasoned(row.change, changeText) },
    ];
    chapters.push({
      id: "recent",
      subject: "Recent",
      title: day ? `Builders earned ${usdText(day.builderFees)} in fees over the last 24 hours` : "Builder fees over the last 24 hours, 7 days and 30 days",
      text: "These are rolling windows that end now, from the data source. They are not the UTC days of the daily history and are not added to it.",
      label: label(),
      caption: "Builder fees, rolling windows",
      note: `Change on the period before. The change over 7 days is withheld: the previous week is not verified. Source ${statsSource()}.`,
      figure: <ReportTable caption="Builder fees, rolling windows" columns={columns} rows={recent.rows} rowId={(row) => row.window} />,
    });
  }

  const weeks = data.weeks.data;
  if (weeks) {
    const { complete, running, partial } = weeksView(weeks);
    const gaps = partial.length;
    const latest = complete[0];
    const columns: DataTableColumn<BuilderCodesWeek>[] = [
      { id: "w", header: "Week, UTC", width: "minmax(0,1fr)", cell: (row) => weekText(row) },
      { id: "f", header: "Builder fees", width: "minmax(96px,auto)", numeric: true, cell: (row) => reasoned(row.builderFees, usdText) },
      { id: "c", header: "Change", width: "minmax(72px,auto)", numeric: true, cell: (row) => reasoned(row.change, changeText) },
      { id: "p", header: "Pairs per day", width: "minmax(96px,auto)", numeric: true, cell: (row) => reasoned(row.pairsPerDay, (n) => fullCountText(Math.round(n))) },
    ];
    if (latest && latest.builderFees.value !== null) {
      chapters.push({
        id: "weeks",
        subject: "Weeks",
        title: latest.change.value !== null ? `Builder fees ${latest.change.value < 0 ? "fell" : "rose"} ${pctText(Math.abs(latest.change.value))} in the last complete week` : `The builders followed earned ${usdText(latest.builderFees.value)} in the last complete week`,
        text: `The last complete week ran ${weekText(latest)}, with ${usdText(latest.builderFees.value)} in the fees of ${followed}. ${gaps === 0 ? `None of the last ${weeks.rows.length} weeks has a day missing.` : `${gaps} of the last ${weeks.rows.length} weeks ${gaps === 1 ? "has" : "have"} a day not read and no figure.`}${running ? ` ${runningLine(running)}` : ""}`,
        label: label(),
        caption: "Builder fees by complete week",
        note: `A week has figures only when all seven days were read. Source ${filesSource()}.`,
        figure: <ReportTable caption="Builder fees by complete week" columns={phone ? columns.filter((column) => column.id !== "p") : columns} rows={complete} rowId={(row) => row.start} />,
      });
    }
  }

  const fees = data.fees.data;
  if (fees && fees.builders.length > 0) {
    const { total, days } = sumOf(fees.total);
    if (days > 0 && total > 0) {
      const first = fees.builders[0];
      const columns: DataTableColumn<BuilderCodesFeeSeries>[] = [
        { id: "n", header: "#", width: "28px", numeric: true, cell: (row) => String(fees.builders.indexOf(row) + 1) },
        { id: "b", header: "Builder", width: "minmax(0,1fr)", cell: (row) => <span className={row.name.text ? undefined : "mono"}>{builderLabel(row)}</span> },
        { id: "f", header: "Builder fees", width: "minmax(96px,auto)", numeric: true, cell: (row) => usdText(row.total) },
        { id: "s", header: "Share", width: "minmax(64px,auto)", numeric: true, cell: (row) => pctText(row.total / total) },
      ];
      chapters.push({
        id: "fees",
        subject: "Builders",
        title: `The largest builder earned ${pctText(first.total / total)} of the fees of ${followed} over ${days} days read`,
        text: `Over ${overRange(range)}, ${days} days were read, with ${usdText(total)} in the fees of ${followed}, not of every builder. The ${fees.builders.length} largest builders are listed; the other ${fullCountText(fees.others.count)} earned ${usdText(fees.others.total)} together.`,
        label: label(),
        caption: "Largest builders by builder fees over the days read",
        note: `A builder whose name is not shown is given by its address. Source ${filesSource()}.`,
        figure: <ReportTable caption="Largest builders by builder fees over the days read" columns={columns} rows={fees.builders} rowId={(row) => row.address} />,
      });
    }
  }

  const rates = data.rates.data;
  const view = rates && rates.builders.length > 0 ? ratesView(rates) : null;
  if (rates && view?.lowest && view.highest) {
    const columns: DataTableColumn<BuilderCodesRateSeries & { low: number; high: number }>[] = [
      { id: "b", header: "Builder", width: "minmax(0,1fr)", cell: (row) => <span className={row.name.text ? undefined : "mono"}>{builderLabel(row)}</span> },
      { id: "m", header: "Median day", width: "minmax(84px,auto)", numeric: true, cell: (row) => bpText(row.medianBp, 2) },
      { id: "l", header: "Lowest day", width: "minmax(84px,auto)", numeric: true, cell: (row) => bpText(row.low, 2) },
      { id: "h", header: "Highest day", width: "minmax(84px,auto)", numeric: true, cell: (row) => bpText(row.high, 2) },
    ];
    chapters.push({
      id: "rates",
      subject: "Rates",
      title: `The ${view.rows.length} largest builders charge between ${bpText(view.lowest.medianBp)} and ${bpText(view.highest.medianBp)}`,
      text: `1 basis point is $1 on a $10,000 trade. The rate of a day is the builder fees over the volume of the same fills, over the last ${rates.days.length} days whatever the range of the page. ${view.flat} of the ${view.rows.length} kept one rate every day. Perpetuals, spot and outcome markets are in one figure; the most a builder may charge is ${rates.limitsBp.perps} bp on perpetuals and ${rates.limitsBp.spot} on spot. The exchange's own fee is not in it.`,
      label: label(),
      caption: "Builder fee rate, by day",
      note: `The largest builders by fees over those days, in that order. Source ${filesSource()}.`,
      figure: <ReportTable caption="Builder fee rate, by day" columns={phone ? columns.filter((column) => column.id !== "l") : columns} rows={view.rows} rowId={(row) => row.address} />,
    });
  }

  const days = dayRows(data);
  const newShare = medianOf(days.map((row) => (row.newPairs === null || !row.pairs ? null : row.newPairs / row.pairs)));
  if (newShare !== null) {
    const known = (value: number | null, text: (n: number) => string) => (value === null ? <NoData reason="This day was not read" /> : text(value));
    const columns: DataTableColumn<TrendsDayRow>[] = [
      { id: "d", header: "Day, UTC", width: "minmax(0,1fr)", cell: (row) => dateText(row.day) },
      { id: "p", header: "Pairs", width: "minmax(72px,auto)", numeric: true, cell: (row) => known(row.pairs, fullCountText) },
      { id: "n", header: "New pairs", width: "minmax(80px,auto)", numeric: true, cell: (row) => known(row.newPairs, fullCountText) },
      { id: "e", header: "Fees per pair", width: "minmax(96px,auto)", numeric: true, cell: (row) => known(row.perPair, usdText) },
    ];
    const caption = `The last ${Math.min(PAPER_DAYS, days.length)} days, the newest first`;
    chapters.push({
      id: "new",
      subject: "New users",
      title: `On the median day, ${pctText(newShare)} of the users of a builder had never used it before`,
      text: "A pair is one wallet on one builder: a wallet that uses two builders the same day counts in both. New means its first day in the files read for that builder.",
      label: label(),
      caption,
      note: `The median is over ${overRange(range)}. Source ${filesSource()}.`,
      figure: <ReportTable caption={caption} columns={phone ? columns.filter((column) => column.id !== "e") : columns} rows={days.slice(0, PAPER_DAYS)} rowId={(row) => row.day} />,
    });
  }

  if (chapters.length === 0) return <ReportWaiting failed={false} onRetry={onRetry} loadingText="Nothing to report yet" />;

  return (
    <PageSection className="space-y-0">
      <ReportSheet kicker="Builder codes · Trends" title={chapters[0].title} deck="The daily history of builder fees on Hyperliquid, by builder and by week, what the largest builders charge, and the most recent windows." readAt={new Date(readAt)} findings={chapters.map((chapter) => ({ id: `report-${chapter.id}`, text: chapter.title }))} sources={sources.list()}>
        {chapters.map((chapter, index) => (
          <div key={chapter.id}>
            <ReportChapter id={`report-${chapter.id}`} n={index + 1} subject={chapter.subject} title={chapter.title} figure={<ReportFigure label={chapter.label} caption={chapter.caption} note={chapter.note}>{chapter.figure}</ReportFigure>}>
              <p>{chapter.text}</p>
            </ReportChapter>
          </div>
        ))}
      </ReportSheet>
    </PageSection>
  );
}
