"use client";

import type { ReactNode } from "react";
import { PageSection } from "@/components/common";
import type { DataTableColumn } from "@/components/socle/DataTable";
import { ReportChapter, ReportSheet } from "@/components/socle/ReportSheet";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { ProjectsBatch, ProjectsCategoryRow, ProjectsIndexRow, ProjectsMoveRow, ProjectsOverview, ProjectsPeakRow } from "@/services/projects";
import { changeText, pctText } from "../../../hip3/shared/labels";
import type { ChapterText } from "../../../perpetuals/shared/report-parts";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { createSourceList, readNote, ReportFigure, ReportTable, ReportWaiting } from "../../../perpetuals/shared/report-parts";
import { Gap } from "../../shared/Gap";
import { dayText, GAP_TEXT, LENDING_NOTE, projectsText, usdText, weekNote } from "../../shared/labels";
import { againstHype, BESIDE_HYPE, largestDays, movesView, oldestReadAt, shareOf, singleProjectCategories } from "../model";
import { earnRows, medianOf, peaksView } from "../figures";

type ChapterId = "directory" | "moves" | "peaks" | "categories" | "batches" | "index";
type Chapter = ChapterText<ChapterId> & { figure: { caption: string; note: string; node: ReactNode } };

/** At most this many rows of a table on paper; the screen has the rest. */
const PAPER_ROWS = 10;

const categoryColumns = (listed: number): DataTableColumn<ProjectsCategoryRow>[] => [
  { id: "label", header: "Category", width: "minmax(0,1fr)", cell: (row) => row.label },
  { id: "projects", header: "Projects", width: "80px", numeric: true, cell: (row) => formatCount(row.projects) },
  { id: "share", header: "Of listed", width: "72px", numeric: true, cell: (row) => pctText(shareOf(row.projects, listed)) },
];
const batchColumns: DataTableColumn<ProjectsBatch>[] = [
  { id: "day", header: "Created on", width: "minmax(0,1fr)", cell: (row) => dayText(row.day) },
  { id: "added", header: "Projects added", width: "112px", numeric: true, cell: (row) => formatCount(row.added) },
];
const indexColumns: DataTableColumn<ProjectsIndexRow>[] = [
  { id: "project", header: "Project", width: "minmax(0,1fr)", cell: (row) => row.title },
  { id: "tvl", header: "TVL", width: "72px", numeric: true, cell: (row) => usdText(row.hlTvl) },
  { id: "change", header: "7 days", width: "96px", numeric: true, cell: (row) => (row.change7d === null ? <Gap text={GAP_TEXT[row.change7dGap ?? "not_reported"]} /> : changeText(row.change7d)) },
  { id: "fees", header: "Fees 24h", width: "96px", numeric: true, cell: (row) => (row.fees24h === null ? <Gap text={GAP_TEXT.not_reported} /> : usdText(row.fees24h)) },
];

const moveColumns = (hype: number): DataTableColumn<ProjectsMoveRow>[] => [
  { id: "project", header: "Project", width: "minmax(0,1fr)", cell: (row) => row.title },
  { id: "from", header: "30 days ago", width: "88px", numeric: true, cell: (row) => usdText(row.fromUsd) },
  { id: "to", header: "TVL", width: "72px", numeric: true, cell: (row) => usdText(row.toUsd) },
  { id: "change", header: "Change", width: "72px", numeric: true, cell: (row) => changeText(row.change) },
  { id: "hype", header: "In HYPE", width: "72px", numeric: true, cell: (row) => changeText(againstHype(row.change, hype)) },
];

const peakColumns: DataTableColumn<ProjectsPeakRow>[] = [
  { id: "project", header: "Project", width: "minmax(0,1fr)", cell: (row) => row.title },
  { id: "now", header: "Last day", width: "72px", numeric: true, cell: (row) => usdText(row.nowUsd) },
  { id: "best", header: "Best", width: "72px", numeric: true, cell: (row) => usdText(row.peakUsd) },
  { id: "day", header: "On", width: "104px", numeric: true, cell: (row) => dayText(row.peakDay) },
  { id: "share", header: "Of its best", width: "88px", numeric: true, cell: (row) => pctText(row.share) },
];

/**
 * The Report of the Projects Overview: one chapter per block that was read, its finding, a sentence and its table, then
 * the method. A project name is directory data: it appears in the tables only, never in a finding or a sentence.
 */
export function ProjectsReport({ data, onRetry }: { data: ProjectsOverview; onRetry: () => void }) {
  const phone = useIsPhone();
  const readAt = oldestReadAt(data);
  const g = data.glance.data;
  const cats = data.byCategory.data;
  const batches = data.batches.data;
  const index = data.byValue.data;
  const moves = data.moves.data;
  if (readAt === null || !g) return <ReportWaiting failed={false} onRetry={onRetry} loadingText="Nothing to report" />;

  const sources = createSourceList();
  const directorySource = sources.cite("directory", `Liquid Terminal, the project directory${readNote(data.asOf.directoryAt)}.`);
  const chapters: Chapter[] = [];

  chapters.push({
    id: "directory",
    subject: "Directory",
    title: `Liquid Terminal lists ${projectsText(g.listed)}; ${formatCount(g.addedLast30d)} were added in the 30 days before the read.`,
    text: `${formatCount(g.linkedToIndex)} rows are linked to a third-party index and none to another section of Liquid Terminal. ${formatCount(g.sitesListed)} rows list a website; none is checked yet.${g.lastWriteAt !== null ? ` The last write on the list was on ${dayText(g.lastWriteAt)}.` : ""}`,
    figure: {
      caption: "The directory at a glance",
      note: `Source ${directorySource}.`,
      node: (
        <ReportTable
          caption="The directory at a glance"
          rowId={(row) => row.label}
          columns={[
            { id: "label", header: "Rows", width: "minmax(0,1fr)", cell: (row) => row.label },
            { id: "value", header: "Count", width: "96px", numeric: true, cell: (row) => row.value },
          ]}
          rows={[
            { label: "Projects listed", value: formatCount(g.listed) },
            { label: "Categories", value: formatCount(g.categories) },
            { label: "Linked to a third-party index", value: formatCount(g.linkedToIndex) },
            { label: "Websites listed", value: formatCount(g.sitesListed) },
            { label: "Public goods approved", value: g.publicGoodsApproved === null ? "not read" : formatCount(g.publicGoodsApproved) },
          ]}
        />
      ),
    },
  });

  if (moves && moves.rows.length > 0) {
    const view = movesView(moves);
    const movesSource = sources.cite("moves", `A third-party index of protocols, public, TVL at 00:00 UTC, and Hyperliquid's daily closes of HYPE, read through Liquid Terminal${readNote(data.moves.readAt)}. The TVL is not measured by Liquid Terminal.`);
    const largest = [...moves.rows].sort((a, b) => b.toUsd - a.toUsd).slice(0, PAPER_ROWS);
    chapters.push({
      id: "moves",
      subject: "Deposits or price",
      title: `HYPE moved ${changeText(moves.hype.change)} in ${moves.days} days; ${formatCount(view.beside)} of the ${projectsText(moves.rows.length)} compared moved with it.`,
      text: `From ${dayText(moves.from)} to ${dayText(moves.to)}. Moved with it means within ${Math.round(BESIDE_HYPE * 100)} points of its change; ${formatCount(view.above)} did better than HYPE. A TVL is in dollars: deposits made in HYPE follow its price, deposits in stablecoins do not and are compared with zero. The page does not know which a project holds. ${formatCount(view.under)} lost value in dollars.`,
      figure: { caption: `The ${formatCount(largest.length)} largest, over ${moves.days} days`, note: `In HYPE: the change once HYPE's own is taken out. Source ${movesSource}.`, node: <ReportTable caption="Change of TVL over 30 days" columns={phone ? moveColumns(moves.hype.change).filter((column) => column.id !== "from" && column.id !== "to") : moveColumns(moves.hype.change)} rows={largest} rowId={(row) => String(row.projectId)} /> },
    });
  }

  const history = data.history.data;
  const peaks = history ? peaksView(history, PAPER_ROWS) : null;
  if (history && peaks && peaks.median !== null) {
    const historySource = sources.cite("history", `A third-party index of protocols, public, TVL at 00:00 UTC, one figure a day kept by Liquid Terminal, the last one of ${dayText(history.to)}. The TVL is not measured by Liquid Terminal.`);
    chapters.push({
      id: "peaks",
      subject: "Best day",
      title: `The median of ${projectsText(history.peaks.length)} holds ${pctText(peaks.median)} of what it held on its best day.`,
      text: `${formatCount(peaks.half)} hold less than half of it. Both figures are in dollars, so HYPE's price moves them too. A best day is looked for in the days kept for each project, since its first one.`,
      figure: { caption: `The ${formatCount(peaks.rows.length)} largest, on ${dayText(history.to)} and on their best day`, note: `Source ${historySource}.`, node: <ReportTable caption="TVL on the last stored day and on the best day" columns={phone ? peakColumns.filter((column) => column.id !== "day") : peakColumns} rows={peaks.rows} rowId={(row) => String(row.projectId)} /> },
    });
  }

  if (cats && cats.rows.length > 0) {
    const top = cats.rows[0];
    chapters.push({
      id: "categories",
      subject: "Categories",
      title: `The largest of the ${formatCount(cats.rows.length)} categories holds ${pctText(shareOf(top.projects, g.listed))} of the rows listed.`,
      text: `${formatCount(singleProjectCategories(cats.rows))} categories carry a single project and ${formatCount(cats.uncategorized)} rows have none. A row with two categories counts in both. No definition is written for a category.`,
      figure: { caption: "Rows by category, the largest first", note: `Source ${directorySource}.`, node: <ReportTable caption="Rows by category" columns={categoryColumns(g.listed)} rows={cats.rows.slice(0, PAPER_ROWS)} rowId={(row) => row.label} /> },
    });
  }

  if (batches && batches.rows.length > 0) {
    const largest = largestDays(batches);
    chapters.push({
      id: "batches",
      subject: "Added",
      title: `The rows were created on ${formatCount(batches.days)} days${largest ? `; the ${formatCount(largest.days)} largest hold ${pctText(shareOf(largest.added, g.listed))} of them` : ""}.`,
      text: "The directory grows by imports: a creation day is a batch, not a launch, so no growth is read from it.",
      figure: { caption: batches.days > batches.rows.length ? `Rows by creation day, the ${formatCount(batches.rows.length)} newest of ${formatCount(batches.days)}` : "Rows by creation day, the newest first", note: `Source ${directorySource}.`, node: <ReportTable caption="Rows by creation day" columns={batchColumns} rows={batches.rows} rowId={(row) => row.day} /> },
    });
  }

  if (index && index.rows.length > 0) {
    const largest = index.rows.slice(0, PAPER_ROWS);
    const each = medianOf(earnRows(index.rows).rows.map((entry) => entry.perMillion));
    const indexSource = sources.cite("index", `A third-party index of protocols, public, read through Liquid Terminal${readNote(data.asOf.indexAt)}. Not measured by Liquid Terminal.`);
    chapters.push({
      id: "index",
      subject: "Third-party index",
      title: `${formatCount(index.withTvl)} of the ${formatCount(index.linked)} linked projects report a TVL on Hyperliquid in a third-party index.`,
      text: `The ${formatCount(largest.length)} largest are listed, sorted by that figure. The list carries no rank and is never added up. ${formatCount(index.underFloor)} figures under ${usdText(index.floorUsd)} are not shown.${each === null ? "" : ` The median project brings ${usdText(each)} in fees a day, paid by its users, for each $1M of TVL.`} ${LENDING_NOTE}.`,
      figure: { caption: "Linked projects by TVL on Hyperliquid, third-party index", note: `${weekNote(index.change7dTo) ? `The change is over ${weekNote(index.change7dTo)}. ` : ""}Source ${indexSource}.`, node: <ReportTable caption="Linked projects by TVL on Hyperliquid" columns={phone ? indexColumns.filter((column) => column.id !== "fees") : indexColumns} rows={largest} rowId={(row) => String(row.projectId)} /> },
    });
  }

  return (
    <PageSection className="space-y-0">
      <ReportSheet
        kicker="Projects · Overview"
        title={chapters[0].title}
        deck="The directory as Liquid Terminal keeps it: a list, not a ranking."
        readAt={new Date(readAt)}
        findings={chapters.map((chapter) => ({ id: `report-${chapter.id}`, text: chapter.title }))}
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
                <ReportFigure label={`Table ${index + 1}`} caption={chapter.figure.caption} note={chapter.figure.note}>
                  {chapter.figure.node}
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
            <p>Every count is a number of rows of the Liquid Terminal directory, not the size of the ecosystem. Category spelling variants are merged.</p>
            <p>The TVL and the fees come from a third-party index, through a key typed by a moderator on the row, never by name. They are on Hyperliquid only, under $1,000 a TVL is not shown, and they are never summed across projects.</p>
          </div>
        </section>
      </ReportSheet>
    </PageSection>
  );
}
