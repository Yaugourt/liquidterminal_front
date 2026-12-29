"use client";

import { useMemo, type ReactNode } from "react";
import { PageSection } from "@/components/common";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { RankBar } from "@/components/socle/RankBar";
import { ReportChapter, ReportSheet } from "@/components/socle/ReportSheet";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { Hip4CategoryRow, Hip4DeployerRow, Hip4MarketRow, Hip4Overview } from "@/services/hip4";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { createSourceList, readNote, ReportFigure, ReportWaiting } from "../../../perpetuals/shared/report-parts";
import { fitColumns, track, type FitColumn } from "../../../hip3/shared/fitColumns";
import { pctText } from "../../../hip3/shared/labels";
import { categoryText, collateralText, contractsText, deployerNote, feeScaleText, REASON } from "../../shared/labels";
import { ClosesCell, MarketTitle } from "../../shared/MarketCell";
import { oldestReadAt } from "../model";
import type { Hip4OddsData } from "@/services/hip4/odds-moves";
import type { Block } from "@/services/perps/types";
import { oddsChapter } from "./OddsChapter";
import { buildHip4Report, type Hip4Chapter } from "./model";

/** Under this width of its box a table of the Report puts the secondary value under the main one. */
const NARROW = 520;

const chapterNote = (text: string, sources: readonly number[]) => `${text} Source${sources.length > 1 ? "s" : ""} ${sources.join(" and ")}.`.trim();

/** A value and, under it, its secondary value: the two-line cell a narrow table uses instead of a further column. */
function TwoLine({ main, sub, title, end = false }: { main: ReactNode; sub?: ReactNode; title?: string; end?: boolean }) {
  return (
    <span className={end ? "flex min-w-0 flex-col items-end" : "flex min-w-0 flex-col"} title={title}>
      <span className="truncate leading-[18px]">{main}</span>
      {sub !== undefined && sub !== null && <span className="truncate text-[12px] leading-4 text-text-secondary">{sub}</span>}
    </span>
  );
}

const contractsCell = (row: Hip4MarketRow) => (row.contracts24h === null ? <NoData reason={REASON.contracts} /> : contractsText(row.contracts24h));
const collateralCell = (row: Hip4MarketRow) => (row.collateralUsdc === null ? <NoData reason={REASON.collateral} /> : collateralText(row.collateralUsdc));

/** The two measures a list of markets may be written by, and the closing list. */
type MarketsKind = "contracts" | "collateral" | "closing";

/**
 * A list of markets on paper. The title is the market's own words in a cell of its own, on up to two lines so the sheet
 * reads it whole. A narrow box keeps the market and the main figure with the secondary one under it; the deployer has its
 * own column wherever it fits.
 */
function MarketsTable({ rows, kind, readAt }: { rows: readonly Hip4MarketRow[]; kind: MarketsKind; readAt: number | null }) {
  const [boxRef, boxWidth] = useMeasuredWidth<HTMLDivElement>();
  const narrow = boxWidth > 0 && boxWidth < NARROW;
  const columns = useMemo(() => {
    const market: FitColumn<Hip4MarketRow> = { id: "market", header: "Market", width: track(180, true), need: 180, fold: 0, cell: (row) => <MarketTitle row={row} /> };
    // The deployer leaves first when the box is too narrow for it: the chapter "By deployer" still gives every deployer.
    const deployer: FitColumn<Hip4MarketRow> = { id: "deployer", header: "Deployer", width: track(60), need: 60, fold: 9, cell: (row) => <span className="mono">{row.deployer}</span> };
    const list: Array<FitColumn<Hip4MarketRow>> = narrow
      ? kind === "closing"
        ? [market, deployer, { id: "closes", header: "Closes, UTC", width: track(104), need: 104, fold: 0, numeric: true, cell: (row) => <ClosesCell row={row} readAt={readAt} until /> }]
        : [
            market,
            deployer,
            {
              id: "figure",
              header: kind === "contracts" ? "Contracts, 24h" : "Collateral, USDC",
              width: track(112),
              need: 112,
              fold: 0,
              numeric: true,
              cell: (row) => <TwoLine end main={kind === "contracts" ? contractsCell(row) : collateralCell(row)} sub={kind === "contracts" ? (row.collateralUsdc === null ? undefined : `${collateralText(row.collateralUsdc)} USDC`) : row.contracts24h === null ? undefined : `${contractsText(row.contracts24h)} contracts`} />,
            },
          ]
      : kind === "closing"
        ? [{ id: "closes", header: "Closes, UTC", width: track(96), need: 96, fold: 0, cell: (row) => <ClosesCell row={row} readAt={readAt} until /> }, market, deployer, { id: "contracts", header: "Contracts, 24h", width: track(100), need: 100, fold: 1, numeric: true, cell: contractsCell }]
        : [market, deployer, { id: "contracts", header: "Contracts, 24h", width: track(100), need: 100, fold: 0, numeric: true, cell: contractsCell }, { id: "collateral", header: "Collateral, USDC", width: track(112), need: 112, fold: 0, numeric: true, cell: collateralCell }];
    return fitColumns(list, boxWidth);
  }, [kind, narrow, boxWidth, readAt]);
  return (
    <div ref={boxRef} className="min-w-0">
      <DataTable caption={kind === "closing" ? "The next closing times" : `The ten markets with the most ${kind}`} columns={columns} rows={rows} rowId={(row) => `${row.kind}-${row.id}`} rowHeight={38} />
    </div>
  );
}

/** One row of the groups table, a category or a deployer. */
interface GroupRow {
  id: string;
  name: string;
  mono: boolean;
  note: string | null;
  marketsOpen: number;
  outcomesOpen: number;
  contracts24h: number | null;
  shareOfContracts: number | null;
  deployer: Hip4DeployerRow | null;
}

/** The markets of a category or of a deployer on paper: the outcomes and the fee scale leave when the box is narrow. */
function GroupsTable({ rows, view }: { rows: readonly GroupRow[]; view: "category" | "deployer" }) {
  const [boxRef, boxWidth] = useMeasuredWidth<HTMLDivElement>();
  const narrow = boxWidth > 0 && boxWidth < NARROW;
  const columns = useMemo(() => {
    const anyContracts = rows.some((row) => row.contracts24h !== null);
    const anyFee = rows.some((row) => row.deployer?.feeScale && feeScaleText(row.deployer.feeScale) !== null);
    const name = (row: GroupRow) => <span title={row.note ?? undefined} className={row.mono ? "mono" : undefined}>{row.name}</span>;
    const contracts = (row: GroupRow) => (row.contracts24h === null ? <NoData reason={REASON.contracts} /> : contractsText(row.contracts24h));
    const share = (row: GroupRow) => (row.shareOfContracts === null ? <NoData reason={REASON.share} /> : pctText(row.shareOfContracts));
    const list: Array<FitColumn<GroupRow> | false> = narrow
      ? [
          { id: "name", header: view === "category" ? "Category" : "Deployer", width: track(120, true), need: 120, fold: 0, cell: (row) => <TwoLine main={name(row)} sub={row.note ?? undefined} /> },
          anyContracts
            ? { id: "contracts", header: "Contracts, 24h", width: track(132), need: 132, fold: 0, numeric: true, cell: (row) => <TwoLine end main={contracts(row)} sub={`${formatCount(row.marketsOpen)} ${row.marketsOpen === 1 ? "market" : "markets"}${row.shareOfContracts === null ? "" : ` · ${pctText(row.shareOfContracts)}`}`} /> }
            : { id: "markets", header: "Markets", width: track(68), need: 68, fold: 0, numeric: true, cell: (row) => formatCount(row.marketsOpen) },
        ]
      : [
          { id: "name", header: view === "category" ? "Category" : "Deployer", width: track(view === "deployer" ? 230 : 140, true), need: view === "deployer" ? 230 : 140, fold: 0, cell: (row) => <TwoLine main={name(row)} sub={row.note ?? undefined} /> },
          { id: "markets", header: "Markets", width: track(68), need: 68, fold: 0, numeric: true, cell: (row) => formatCount(row.marketsOpen) },
          { id: "outcomes", header: "Outcomes", width: track(76), need: 76, fold: 3, numeric: true, cell: (row) => formatCount(row.outcomesOpen) },
          anyContracts && { id: "contracts", header: "Contracts, 24h", width: track(100), need: 100, fold: 0, numeric: true, cell: contracts },
          anyContracts && { id: "share", header: "Share", width: track(64), need: 64, fold: 1, numeric: true, cell: share },
          view === "deployer" && anyFee && { id: "fee", header: "Fee scale", width: track(84), need: 84, fold: 2, numeric: true, cell: (row) => { const text = row.deployer?.feeScale ? feeScaleText(row.deployer.feeScale) : null; return text === null ? <NoData reason={REASON.feeScale} /> : text; } },
        ];
    return fitColumns(list.filter((column): column is FitColumn<GroupRow> => column !== false), boxWidth);
  }, [rows, view, narrow, boxWidth]);
  return (
    <div ref={boxRef} className="min-w-0">
      <DataTable caption={`Open markets by ${view}`} columns={columns} rows={rows} rowId={(row) => row.id} rowHeight={38} />
    </div>
  );
}

const categoryRow = (row: Hip4CategoryRow): GroupRow => ({ id: row.category, name: categoryText(row.category), mono: false, note: null, marketsOpen: row.marketsOpen, outcomesOpen: row.outcomesOpen, contracts24h: row.contracts24h, shareOfContracts: row.shareOfContracts, deployer: null });
const deployerRow = (row: Hip4DeployerRow): GroupRow => ({ id: row.deployer, name: row.deployer, mono: true, note: deployerNote(row), marketsOpen: row.marketsOpen, outcomesOpen: row.outcomesOpen, contracts24h: row.contracts24h, shareOfContracts: row.shareOfContracts, deployer: row });

interface Line {
  id: string;
  label: string;
  value: ReactNode;
}

/** A short two-column table of labelled figures. */
function LinesTable({ caption, head, rows }: { caption: string; head: string; rows: readonly Line[] }) {
  const columns: DataTableColumn<Line>[] = [
    { id: "what", header: head, width: "minmax(0,1fr)", cell: (row) => row.label },
    { id: "value", header: "Count", width: "minmax(72px,auto)", numeric: true, cell: (row) => row.value },
  ];
  return <DataTable caption={caption} columns={columns} rows={rows} rowId={(row) => row.id} rowHeight={30} />;
}

/** Counts of open markets as bars, each with its share of the total. No bar is drawn under 1%: it could not be told from nothing. */
function CountBars({ caption, head, rows, total }: { caption: string; head: string; rows: ReadonlyArray<{ id: string; label: string; count: number }>; total: number }) {
  return (
    <RankBar
      caption={caption}
      head={[head, "", "Markets", "Share"]}
      max={Math.max(...rows.map((row) => row.count), 1)}
      rows={rows.map((row) => ({ id: row.id, label: row.label, segments: row.count / total >= 0.01 ? [{ value: row.count, tone: "hip3" as const }] : [], value: formatCount(row.count), share: pctText(row.count / total) }))}
    />
  );
}

/**
 * The Report of the HIP-4 Overview: the same page written on paper, from the answer the screen already holds (no second
 * read). The title is the strongest finding, the contents list the findings, each chapter has its table, then the method
 * and the numbered sources with their read times. A block that was not read leaves its chapter unwritten. Every table has
 * the columns of its chapter only, so none scrolls: a narrow table puts the secondary value under the main one.
 */
export function Hip4Report({ data, odds, onRetry }: { data: Hip4Overview; odds: Block<Hip4OddsData> | null; onRetry: () => void }) {
  const moved = oddsChapter(odds);
  const withOdds = moved !== null;
  const model = useMemo(() => buildHip4Report(data, withOdds), [data, withOdds]);
  const readAt = oldestReadAt(data);
  if (model.chapters.length === 0 || readAt === null) return <ReportWaiting failed={false} onRetry={onRetry} loadingText="No market to report" />;

  const sources = createSourceList();
  const listSource = () => sources.cite("list", `Hyperliquid, list of the outcome markets and their template registry, read through Liquid Terminal${readNote(data.asOf.marketsAt)}.`);
  const contextsSource = () => sources.cite("contexts", `Hyperliquid, 24 hour volume and tokens in circulation of each outcome, read through Liquid Terminal${readNote(data.asOf.contextsAt)}.`);
  const counters = { table: 0 };
  const label = () => `Table ${++counters.table}`;

  const g = data.glance.data;
  const traded = data.mostTraded.data;
  const closing = data.closingSoon.data;

  const draw = (chapter: Hip4Chapter): { label: string; caption: string; note: ReactNode; figure: ReactNode } | null => {
    switch (chapter.id) {
      case "markets": {
        if (!g) return null;
        const rows: Line[] = [
          { id: "total", label: "Open markets", value: formatCount(g.marketsOpen.total) },
          { id: "questions", label: "Questions", value: formatCount(g.marketsOpen.questions) },
          { id: "isolated", label: "Isolated outcomes", value: formatCount(g.marketsOpen.isolated) },
        ];
        return { label: label(), caption: "The open markets", note: chapterNote(`The ${formatCount(g.outcomesOpen)} outcomes of the open markets are counted in them.`, [listSource()]), figure: <LinesTable caption="The open markets" head="Markets" rows={rows} /> };
      }
      case "contracts":
        if (!traded) return null;
        return { label: label(), caption: "The ten markets with the most contracts, 24h", note: chapterNote("Contracts, not dollars.", [listSource(), contextsSource()]), figure: <MarketsTable rows={traded.byContracts} kind="contracts" readAt={data.asOf.marketsAt ?? data.mostTraded.readAt} /> };
      case "collateral":
        if (!traded) return null;
        return { label: label(), caption: "The ten markets with the most collateral, USDC", note: chapterNote("Liquid Terminal's own method.", [listSource(), contextsSource()]), figure: <MarketsTable rows={traded.byCollateral} kind="collateral" readAt={data.asOf.marketsAt ?? data.mostTraded.readAt} /> };
      case "category":
        if (!data.byCategory.data) return null;
        return { label: label(), caption: "Open markets by category", note: chapterNote("Ordered by contracts.", [listSource(), contextsSource()]), figure: <GroupsTable rows={data.byCategory.data.rows.map(categoryRow)} view="category" /> };
      case "deployer":
        if (!data.byDeployer.data) return null;
        return { label: label(), caption: "Open markets by deployer", note: chapterNote("Ordered by contracts.", [listSource(), contextsSource()]), figure: <GroupsTable rows={data.byDeployer.data.rows.map(deployerRow)} view="deployer" /> };
      case "closing": {
        if (!g) return null;
        const rows: Line[] = [
          { id: "h1", label: "Within 1 hour", value: formatCount(g.closes.h1) },
          { id: "h24", label: "Within 24 hours", value: formatCount(g.closes.h24) },
          { id: "d7", label: "Within 7 days", value: formatCount(g.closes.d7) },
          { id: "later", label: "Closing later", value: formatCount(g.closes.later) },
          { id: "none", label: "No closing time", value: formatCount(g.closes.noKey) },
          { id: "await", label: "Awaiting settlement", value: formatCount(g.awaiting) },
        ];
        return { label: label(), caption: "Open markets by closing window", note: chapterNote("The first three rows are cumulative.", [listSource()]), figure: <LinesTable caption="Open markets by closing window" head="Closes" rows={rows} /> };
      }
      case "next":
        if (!closing) return null;
        return {
          label: label(),
          caption: "The next closing times",
          note: chapterNote("In is counted from the read of the list.", [listSource()]),
          figure: <MarketsTable rows={closing.rows} kind="closing" readAt={data.asOf.marketsAt ?? data.closingSoon.readAt} />,
        };
    }
  };

  // Beside the findings: every open market once, by the time left before it closes, then by category.
  const total = g?.marketsOpen.total ?? 0;
  const categories = data.byCategory.data?.rows.filter((row) => row.marketsOpen > 0) ?? [];
  const openingFigure =
    g && total > 0 ? (
      <div className="space-y-8">
        <ReportFigure label="Figure 1" caption="Open markets, by time left before closing" note={chapterNote("Each market is counted once. No bar is drawn under 1%.", [listSource()])}>
          <CountBars
            caption="Open markets by time left before closing"
            head="Closes"
            total={total}
            rows={[
              { id: "h1", label: "Within 1 hour", count: g.closes.h1 },
              { id: "h24", label: "1 to 24 hours", count: g.closes.h24 - g.closes.h1 },
              { id: "d7", label: "1 to 7 days", count: g.closes.d7 - g.closes.h24 },
              { id: "later", label: "After 7 days", count: g.closes.later },
              { id: "none", label: "No closing time", count: g.closes.noKey },
              { id: "await", label: "Awaiting settlement", count: g.awaiting },
            ]}
          />
        </ReportFigure>
        {categories.length > 1 && (
          <ReportFigure label="Figure 2" caption="Open markets, by category" note={chapterNote("No bar is drawn under 1%.", [listSource()])}>
            <CountBars
              caption="Open markets by category"
              head="Category"
              total={total}
              rows={[...categories].sort((a, b) => b.marketsOpen - a.marketsOpen).map((row) => ({ id: row.category, label: categoryText(row.category), count: row.marketsOpen }))}
            />
          </ReportFigure>
        )}
      </div>
    ) : undefined;

  // The chapters are drawn first, so the source numbers they cite are known before the list is printed.
  const drawn: Array<{ chapter: Pick<Hip4Chapter, "subject" | "title" | "text"> & { id: string }; figure: ReturnType<typeof draw> }> = model.chapters.map((chapter) => ({ chapter, figure: draw(chapter) })).filter((entry) => entry.figure !== null);
  if (moved) {
    const note = chapterNote("Odds in percent, change in points.", [sources.cite("odds", moved.source)]);
    drawn.push({ chapter: { id: "odds", subject: moved.subject, title: moved.title, text: moved.text }, figure: { label: label(), caption: moved.caption, note, figure: moved.figure } });
  }

  return (
    <PageSection className="space-y-0">
      <ReportSheet
        kicker="HIP-4 · Overview"
        title={model.title}
        deck={model.deck}
        readAt={new Date(readAt)}
        findings={drawn.map(({ chapter }) => ({ id: `report-${chapter.id}`, text: chapter.title }))}
        figure={openingFigure}
        sources={sources.list()}
      >
        {drawn.map(({ chapter, figure }, index) => (
          <div key={chapter.id}>
            <ReportChapter id={`report-${chapter.id}`} n={index + 1} subject={chapter.subject} title={chapter.title} figure={figure ? <ReportFigure label={figure.label} caption={figure.caption} note={figure.note}>{figure.figure}</ReportFigure> : undefined}>
              <p>{chapter.text}</p>
            </ReportChapter>
          </div>
        ))}
        <section aria-label="Method" className="mt-10 grid grid-cols-[56px_minmax(0,1fr)] gap-x-10 border-t-2 border-text-primary pt-5 max-[900px]:grid-cols-1">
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
