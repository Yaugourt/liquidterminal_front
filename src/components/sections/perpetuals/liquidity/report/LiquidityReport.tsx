"use client";

import { useMemo, type ReactNode } from "react";
import { PageSection } from "@/components/common";
import type { DataTableColumn } from "@/components/socle/DataTable";
import { MarketName } from "@/components/socle/DexTag";
import { Legend } from "@/components/socle/Legend";
import { RankBar } from "@/components/socle/RankBar";
import { ReportChapter, ReportSheet } from "@/components/socle/ReportSheet";
import { formatCount, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { LiquiditySeries, PerpsLiquidity } from "@/services/perps";
import { hourText, marketHref, marketText } from "../../shared/labels";
import { createSourceList, readNote, ReportFigure, ReportTable, ReportWaiting } from "../../shared/report-parts";
import { NoData } from "../../shared/checkup/NoData";
import { costCell, depthCell, imbalanceCell, spreadCell } from "../cells";
import { groupName } from "../panels/DexPanel";
import { HistoryProbe } from "../panels/HistoryPanel";
import { bandOf, bpText, costOf, COST_SIZES, DEFAULT_BAND, DEFAULT_COST_SIZE, historyFigures, historyValues, rankLists, REPORT_ROWS, sortCards, type HistoryFigures, type LiquidityMarket } from "../model";
import { buildLiquidityReport, REPORT_HISTORY_HOURS, reportFacts, type ChapterText } from "./model";
import { STOP_BOOK_ANCHOR, StopBookChapter, stopBookFinding, stopBookSource } from "./StopBookChapter";
import type { ReadBook } from "../stop-book";

const marketColumn = (): DataTableColumn<LiquidityMarket> => ({ id: "market", header: "Market", width: "minmax(112px,1fr)", cell: (m) => <MarketName id={m.id} href={marketHref(m.id)} /> });

/** Colours of a native / HIP-3 drawing, named under it. */
const LEGEND = (
  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[13px] leading-5 text-text-secondary">
    <Legend items={[{ label: "Native", tone: "native" }, { label: "HIP-3", tone: "hip3" }]} />
  </div>
);

/** A row of the history table of the Report: one measure and its four figures. */
interface HistoryRow {
  id: string;
  label: string;
  figures: HistoryFigures;
  unit: "bp" | "usd";
}

/**
 * The Report of the Liquidity tab: the same page written on paper, from the answer the screen already holds, plus
 * one read of the hourly history of the market the page is on (seven days). The title is the strongest finding, the
 * contents list the findings, each chapter has its table, then the method and the numbered sources with their read
 * times. A block that was not read, or a cost that is read for fewer than two markets, leaves its chapter unwritten.
 */
export function LiquidityReport({ data, market, books, onRetry }: { data: PerpsLiquidity; market: string | null; books: readonly ReadBook[]; onRetry: () => void }) {
  if (market === null) return <ReportBody data={data} history={null} books={books} onRetry={onRetry} />;
  return (
    <HistoryProbe market={market} hours={REPORT_HISTORY_HOURS}>
      {(read) => <ReportBody data={data} history={{ market, series: read.data?.series.data ?? null, readAt: read.data?.series.readAt ?? null }} books={books} onRetry={onRetry} />}
    </HistoryProbe>
  );
}

/** The sheet itself, once the history of the market is known (or known to be missing). */
function ReportBody({ data, history, books, onRetry }: { data: PerpsLiquidity; history: { market: string; series: LiquiditySeries | null; readAt: number | null } | null; books: readonly ReadBook[]; onRetry: () => void }) {
  const market = history?.market ?? null;
  const series = history?.series ?? null;
  const facts = useMemo(() => reportFacts(data, market !== null && series !== null ? { market, series } : null), [data, market, series]);
  const model = useMemo(() => (facts ? buildLiquidityReport(data, facts) : null), [data, facts]);
  const readAt = data.rows.readAt;
  if (!facts || !model || model.chapters.length === 0 || readAt === null) return <ReportWaiting failed={false} onRetry={onRetry} loadingText="No liquidity to report" />;

  const sources = createSourceList();
  const booksSource = () => sources.cite("books", `Hyperliquid, order books of each market${readNote(data.rows.readAt)}.`);
  const costSource = () => sources.cite("cost", `HypeDexer, cost of a market order${readNote(data.cost.readAt)}.`);
  const historySource = () => sources.cite("history", `Liquid Terminal, hourly books stored by the service${readNote(history?.readAt)}.`);
  const counters = { figure: 1, table: 0 };
  const label = (kind: "figure" | "table") => `${kind === "figure" ? "Figure" : "Table"} ${++counters[kind]}`;
  const { markets } = facts;

  const draw = (chapter: ChapterText): { label: string; caption: string; note: ReactNode; figure: ReactNode } | null => {
    switch (chapter.id) {
      case "spread": {
        const rows = [...markets].filter((m) => m.row.spreadBp !== null).sort((a, b) => b.row.spreadBp! - a.row.spreadBp! || a.id.localeCompare(b.id)).slice(0, REPORT_ROWS);
        const columns: DataTableColumn<LiquidityMarket>[] = [
          marketColumn(),
          { id: "spread", header: "Spread · bp", width: "minmax(76px,auto)", numeric: true, cell: spreadCell },
          { id: "d50", header: "Depth 50 bp", width: "minmax(140px,auto)", numeric: true, cell: (m) => depthCell(m, 50) },
        ];
        return {
          label: label("table"),
          caption: `The ${formatCount(rows.length)} markets with the widest spread`,
          note: `Spread in basis points of the mid, from the exact book. Source ${booksSource()}.`,
          figure: <ReportTable caption="The markets with the widest spread" columns={columns} rows={rows} rowId={(m) => m.id} />,
        };
      }
      case "depth": {
        const rows = sortCards(markets, "depth", DEFAULT_BAND, DEFAULT_COST_SIZE).slice(0, REPORT_ROWS);
        const columns: DataTableColumn<LiquidityMarket>[] = [
          marketColumn(),
          { id: "d50", header: "Depth 50 bp", width: "minmax(140px,auto)", numeric: true, cell: (m) => depthCell(m, 50) },
          { id: "imb", header: "Imbalance", width: "minmax(72px,auto)", numeric: true, cell: (m) => imbalanceCell(m, DEFAULT_BAND) },
        ];
        return {
          label: label("table"),
          caption: `The ${formatCount(rows.length)} deepest markets, depth within 50 bp`,
          note: `Both sides together; ≥ is a lower bound where a book is aggregated and a range is written where the books leave a wide gap. The imbalance is the bid depth minus the ask depth over their sum. Source ${booksSource()}.`,
          figure: <ReportTable caption="The deepest markets" columns={columns} rows={rows} rowId={(m) => m.id} />,
        };
      }
      case "cost": {
        const lists = rankLists(markets, DEFAULT_COST_SIZE);
        const rows = markets.filter((m) => costOf(m, DEFAULT_COST_SIZE) !== null).sort((a, b) => costOf(a, DEFAULT_COST_SIZE)! - costOf(b, DEFAULT_COST_SIZE)! || a.id.localeCompare(b.id)).slice(0, REPORT_ROWS);
        const columns: DataTableColumn<LiquidityMarket>[] = [
          marketColumn(),
          ...COST_SIZES.map((size) => ({ id: size.value, header: size.label, width: "minmax(64px,auto)", numeric: true, cell: (m: LiquidityMarket) => costCell(m, size.value) })),
        ];
        return {
          label: label("table"),
          caption: `The ${formatCount(rows.length)} priced markets of ${formatCount(lists.priced)}, cheapest first for a $100K order`,
          note: `Cost in basis points of the mid, the mean of a buy and a sell. Source ${costSource()}.`,
          figure: <ReportTable caption="The cost of a market order, by market" columns={columns} rows={rows} rowId={(m) => m.id} />,
        };
      }
      case "dex": {
        const groups = facts.groups;
        if (!groups) return null;
        const rows = [groups.total, ...groups.byDex];
        const columns: DataTableColumn<(typeof rows)[number]>[] = [
          { id: "group", header: "Group", width: "minmax(64px,1fr)", cell: (g) => groupName(g) },
          { id: "markets", header: "Markets", width: "minmax(60px,auto)", numeric: true, cell: (g) => formatCount(g.markets) },
          { id: "spread", header: "Spread · bp", width: "minmax(76px,auto)", numeric: true, cell: (g) => (g.medianSpreadBp === null ? <NoData reason="No market of this group has a spread" /> : bpText(g.medianSpreadBp)) },
          { id: "d50", header: "Depth 50 bp", width: "minmax(84px,auto)", numeric: true, cell: (g) => (g.depthUsd[50] === null ? <NoData reason="No market of this group has both sides of this band" /> : formatUsdFigure(g.depthUsd[50])) },
        ];
        return {
          label: label("table"),
          caption: "Liquidity by DEX",
          note: `Spread is the median of the group. Depth is the sum over the markets that have both sides of the band read. Source ${booksSource()}.`,
          figure: <ReportTable caption="Liquidity by DEX" columns={columns} rows={rows} rowId={(g) => g.key} />,
        };
      }
      case "history": {
        const h = facts.history;
        if (!h) return null;
        const measures: HistoryRow[] = [
          { id: "spread", label: "Spread bp", figures: historyFigures(h.series, historyValues(h.series, "spread", DEFAULT_BAND, DEFAULT_COST_SIZE)), unit: "bp" },
          { id: "depth", label: "Depth 50bp", figures: historyFigures(h.series, historyValues(h.series, "depth", DEFAULT_BAND, DEFAULT_COST_SIZE)), unit: "usd" },
        ];
        const cost = historyFigures(h.series, historyValues(h.series, "cost", DEFAULT_BAND, DEFAULT_COST_SIZE));
        if (cost.present > 0) measures.push({ id: "cost", label: "Cost $100K", figures: cost, unit: "bp" });
        const text = (row: HistoryRow, value: number | null) => (value === null ? "" : row.unit === "usd" ? formatUsdFigure(value) : bpText(value));
        const columns: DataTableColumn<HistoryRow>[] = [
          { id: "measure", header: "Measure", width: "minmax(80px,1fr)", cell: (r) => r.label },
          { id: "median", header: "Median", width: "minmax(64px,auto)", numeric: true, cell: (r) => text(r, r.figures.median) },
          { id: "last", header: "Last hour", width: "minmax(64px,auto)", numeric: true, cell: (r) => text(r, r.figures.last?.value ?? null) },
          { id: "high", header: "Highest", width: "minmax(64px,auto)", numeric: true, cell: (r) => text(r, r.figures.highest?.value ?? null) },
          { id: "low", header: "Lowest", width: "minmax(64px,auto)", numeric: true, cell: (r) => text(r, r.figures.lowest?.value ?? null) },
        ];
        const last = measures[0].figures.last;
        return {
          label: label("table"),
          caption: `${marketText(h.market)} over 7 days, hour by hour`,
          note: `The last hour is ${last ? hourText(last.time) : "not known"}. Depth is a lower bound where a book is aggregated. Source ${historySource()}.`,
          figure: <ReportTable caption="Liquidity history of one market" columns={columns} rows={measures} rowId={(r) => r.id} />,
        };
      }
    }
  };

  // The chapters are drawn first, so the source numbers they cite are known before the list is printed.
  const drawn = model.chapters.map((chapter) => ({ chapter, figure: draw(chapter) })).filter((entry) => entry.figure !== null);
  const deepest = sortCards(markets, "depth", DEFAULT_BAND, DEFAULT_COST_SIZE).filter((m) => bandOf(m, DEFAULT_BAND).totalUsd !== null).slice(0, 8);
  const titleFigure =
    deepest.length > 0 ? (
      <ReportFigure label="Figure 1" caption={`Depth within ${DEFAULT_BAND} bp of the mid, the ${formatCount(deepest.length)} deepest markets`} note={`Both sides together; at least where a book is aggregated. Source ${booksSource()}.`}>
        <RankBar
          caption="Depth within 50 bp of the mid, by market"
          head={["Market", "", "Depth"]}
          rows={deepest.map((m) => ({ id: m.id, label: <MarketName id={m.id} />, segments: [{ value: bandOf(m, DEFAULT_BAND).totalUsd ?? 0, tone: m.dex === null ? ("native" as const) : ("hip3" as const) }], value: depthCell(m, DEFAULT_BAND) }))}
        />
        {LEGEND}
      </ReportFigure>
    ) : undefined;

  // The stop orders: a chapter only when a market has a book to speak of.
  const finding = stopBookFinding(books);
  const stops = finding ? { source: sources.cite("stops", stopBookSource(books)), table: ++counters.table } : null;
  const findings = drawn.map(({ chapter }) => ({ id: `report-${chapter.id}`, text: chapter.title }));
  if (finding) findings.push({ id: STOP_BOOK_ANCHOR, text: finding });

  return (
    <PageSection className="space-y-0">
      <ReportSheet
        kicker="Perpetuals · Liquidity"
        title={model.title}
        deck={model.deck}
        readAt={new Date(readAt)}
        findings={findings}
        figure={titleFigure}
        sources={sources.list()}
      >
        {drawn.map(({ chapter, figure }, index) => (
          <div key={chapter.id}>
            <ReportChapter id={`report-${chapter.id}`} n={index + 1} subject={chapter.subject} title={chapter.title} figure={figure ? <ReportFigure label={figure.label} caption={figure.caption} note={figure.note}>{figure.figure}</ReportFigure> : undefined}>
              <p>{chapter.text}</p>
            </ReportChapter>
          </div>
        ))}
        {stops && <StopBookChapter books={books} source={stops.source} n={drawn.length + 1} table={stops.table} />}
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
