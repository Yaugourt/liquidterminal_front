"use client";

import { useMemo, type ReactNode } from "react";
import { PageSection } from "@/components/common";
import { bucketSpan, StackedBars } from "@/components/socle/charts/StackedBars";
import type { DataTableColumn } from "@/components/socle/DataTable";
import { MarketName } from "@/components/socle/DexTag";
import { Legend } from "@/components/socle/Legend";
import { RankBar } from "@/components/socle/RankBar";
import { ReportChapter, ReportSheet } from "@/components/socle/ReportSheet";
import { TipFigure } from "@/components/socle/RowTip";
import { formatUtcClock, formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatCount, formatMarketPrice, formatMultiple, formatPct, formatShare, formatUsdAxis, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { PerpsLiquidations } from "@/services/perps";
import { createSourceList, ReportFigure, readNote, ReportTable } from "../../shared/report-parts";
import { axisMarks, oldestRead, periodWords, smallShare, stepWords, type CascadeFacts, type LargestFacts, type MarketFacts, type SizeFacts } from "../model";
import { buildLiquidationsReport, REPORT_FIGURE_MARKETS, REPORT_LARGEST, REPORT_MARKETS, REPORT_MINUTES, reportFacts, type ChapterText } from "./model";

const usd = (value: number | null) => formatUsdFigure(value);
const timeUtc = (ms: number) => `${formatUtcDay(ms)} ${formatUtcClock(ms)}`;
const part = (value: number | null) => smallShare(value);

const LONGS_SHORTS_LEGEND = (
  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[13px] leading-5 text-text-secondary">
    <Legend items={[{ label: "Longs liquidated", tone: "down" }, { label: "Shorts liquidated", tone: "up" }]} />
  </div>
);

/**
 * The Report of the Liquidations tab: the same page written on paper, from the answer the screen already holds
 * (no second read). The title is the strongest finding, the contents list the findings, each chapter has its
 * table or figure, then the method and the numbered sources with their read times. A block the answer could not
 * give leaves its chapter unwritten.
 */
export function LiquidationsReport({ data }: { data: PerpsLiquidations }) {
  const facts = useMemo(() => reportFacts(data), [data]);
  const model = useMemo(() => buildLiquidationsReport(data, facts), [data, facts]);
  const readAt = oldestRead(data);
  if (readAt === null || model.chapters.length === 0) return null;

  // Source numbers are given in the order the sources are first cited, so the list never has a gap.
  const sources = createSourceList();
  const names = (block: { source: readonly string[] }) => (block.source.includes("hyperliquid") ? ", with open interest from Hyperliquid" : "");
  const cite = (key: "totals" | "chart" | "byMarket" | "classes" | "top" | "cascades", what: string) => {
    const block = data[key];
    return sources.cite(key, `Liquid Terminal, table of liquidations, ${what}${names(block)}${readNote(block.readAt)}.`);
  };
  const windowText = `${timeUtc(data.window.fromMs)} to ${timeUtc(data.window.toMs)} UTC`;
  const words = periodWords(data.period);
  const counters = { figure: 1, table: 0 };
  const label = (kind: "figure" | "table") => `${kind === "figure" ? "Figure" : "Table"} ${++counters[kind]}`;

  const timelineFigure = (height: number) => {
    const tl = facts.timeline;
    if (!tl) return null;
    return (
      <>
        <StackedBars
          label={`Liquidations by ${stepWords(tl.stepMinutes)} over ${words}, longs and shorts stacked`}
          height={height}
          buckets={tl.bars.map((bar) => ({ t: bar.t, below: bar.longUsd, above: bar.shortUsd, partial: !bar.complete }))}
          axisLabel={axisMarks(data.period)}
          tip={(bucket) => (
            <>
              <span className="block text-text-secondary">{bucketSpan(bucket.t, tl.stepMs)}</span>
              <TipFigure label="Longs" value={usd(bucket.below)} tone="down" />
              <br />
              <TipFigure label="Shorts" value={usd(bucket.above)} tone="up" />
            </>
          )}
        />
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[13px] leading-5 text-text-secondary">
          <Legend items={[{ label: "Longs liquidated", tone: "down" }, { label: "Shorts liquidated", tone: "up" }, { label: "Lighter bars: period cut or in progress" }]} />
        </div>
      </>
    );
  };

  const draw = (chapter: ChapterText): { label: string; caption: string; note: ReactNode; figure: ReactNode } | null => {
    switch (chapter.id) {
      case "totals": {
        const r = facts.ribbon;
        if (!r) return null;
        const average = (amount: number, events: number) => (events > 0 ? amount / events : null);
        const rows = [
          ...(r.long ? [{ id: "long", side: "Longs", usd: r.long.usd, usdShare: r.long.usdShare, events: r.long.count, eventShare: r.long.countShare, avg: r.long.avgUsd }] : []),
          ...(r.short ? [{ id: "short", side: "Shorts", usd: r.short.usd, usdShare: r.short.usdShare, events: r.short.count, eventShare: r.short.countShare, avg: r.short.avgUsd }] : []),
          ...(r.noSide ? [{ id: "none", side: "No side", usd: r.noSide.usd, usdShare: r.noSide.usdShare, events: r.noSide.count, eventShare: r.noSide.countShare, avg: average(r.noSide.usd, r.noSide.count) }] : []),
          { id: "total", side: "Total", usd: r.volumeUsd, usdShare: r.volumeUsd > 0 ? 1 : null, events: r.events, eventShare: r.events > 0 ? 1 : null, avg: r.avgUsd },
        ];
        return {
          label: label("table"),
          caption: `Amount and events liquidated in ${words}, by side`,
          note: `A long that is liquidated is a forced sale; a short is a forced purchase. Events with no side are in neither. Window ${windowText}. Source ${cite("totals", "totals of the window")}.`,
          figure: (
            <ReportTable
              caption="Liquidations by side"
              rows={rows}
              rowId={(row) => row.id}
              columns={[
                { id: "side", header: "Side", width: "minmax(0,1fr)", cell: (row) => row.side },
                { id: "usd", header: "Amount", width: "minmax(72px,auto)", numeric: true, cell: (row) => usd(row.usd) },
                { id: "usdShare", header: "Share", width: "minmax(56px,auto)", numeric: true, cell: (row) => part(row.usdShare) },
                { id: "events", header: "Events", width: "minmax(64px,auto)", numeric: true, cell: (row) => formatCount(row.events) },
                { id: "eventShare", header: "Share", width: "minmax(56px,auto)", numeric: true, cell: (row) => part(row.eventShare) },
                { id: "avg", header: "Average", width: "minmax(64px,auto)", numeric: true, cell: (row) => usd(row.avg) },
              ]}
            />
          ),
        };
      }
      case "timeline": {
        const tl = facts.timeline;
        if (!tl) return null;
        const columns: DataTableColumn<(typeof tl.busiest)[number]>[] = [
          { id: "period", header: `Period of ${stepWords(tl.stepMinutes)}`, width: "minmax(0,1fr)", cell: (bar) => `${timeUtc(bar.t)}` },
          { id: "usd", header: "Liquidated", width: "minmax(72px,auto)", numeric: true, cell: (bar) => usd(bar.drawnUsd) },
          { id: "longs", header: "Longs", width: "minmax(64px,auto)", numeric: true, cell: (bar) => usd(bar.longUsd) },
          { id: "shorts", header: "Shorts", width: "minmax(64px,auto)", numeric: true, cell: (bar) => usd(bar.shortUsd) },
          { id: "events", header: "Events", width: "minmax(56px,auto)", numeric: true, cell: (bar) => formatCount(bar.longCount + bar.shortCount) },
          { id: "multiple", header: "x median", width: "minmax(64px,auto)", numeric: true, cell: (bar) => formatMultiple(bar.drawnUsd, tl.medianUsd) },
        ];
        return {
          label: label("figure"),
          caption: `Amount liquidated by period of ${stepWords(tl.stepMinutes)} over ${words}, longs and shorts`,
          note: `Bars of ${stepWords(tl.stepMinutes)}, UTC. Events with no side are not drawn. The table ranks the complete periods only. Source ${cite("chart", "timeline")}.`,
          figure: (
            <>
              {timelineFigure(208)}
              <div className="mt-4">
                <ReportTable caption="The busiest periods" columns={columns} rows={tl.busiest} rowId={(bar) => String(bar.t)} />
              </div>
            </>
          ),
        };
      }
      case "markets": {
        const m = facts.markets;
        if (!m) return null;
        const columns: DataTableColumn<MarketFacts>[] = [
          { id: "market", header: "Market", width: "minmax(0,1fr)", cell: (row) => <MarketName id={row.market} /> },
          { id: "usd", header: "Liquidated", width: "minmax(72px,auto)", numeric: true, cell: (row) => usd(row.usd) },
          { id: "share", header: "Share", width: "minmax(56px,auto)", numeric: true, cell: (row) => part(row.share) },
          { id: "events", header: "Events", width: "minmax(56px,auto)", numeric: true, cell: (row) => formatCount(row.events) },
          { id: "longs", header: "Longs", width: "minmax(56px,auto)", numeric: true, cell: (row) => formatShare(row.longShare, 1) },
          { id: "largest", header: "Largest", width: "minmax(64px,auto)", numeric: true, cell: (row) => usd(row.largestUsd) },
          { id: "oi", header: "Liq. / OI", width: "minmax(64px,auto)", numeric: true, cell: (row) => (row.liqToOi === null ? null : formatPct(row.liqToOi, { decimals: 2 })) },
        ];
        return {
          label: label("table"),
          caption: `The ${formatCount(Math.min(REPORT_MARKETS, m.rows.length))} markets with the most liquidated in ${words}`,
          note: `Longs is the longs' part of the market's amount. Liq. / OI is the amount over the market's open interest at the last market read. ${formatCount(m.rows.length)} markets in all. Source ${cite("byMarket", "by market")}.`,
          figure: <ReportTable caption="Liquidations by market" columns={columns} rows={m.rows.slice(0, REPORT_MARKETS)} rowId={(row) => row.market} />,
        };
      }
      case "sizes": {
        const s = facts.sizes;
        if (!s) return null;
        const columns: DataTableColumn<SizeFacts>[] = [
          { id: "size", header: "Size", width: "minmax(0,1fr)", cell: (row) => row.label },
          { id: "events", header: "Events", width: "minmax(56px,auto)", numeric: true, cell: (row) => formatCount(row.events) },
          { id: "eventShare", header: "% events", width: "minmax(56px,auto)", numeric: true, cell: (row) => part(row.eventShare) },
          { id: "usd", header: "Amount", width: "minmax(64px,auto)", numeric: true, cell: (row) => usd(row.usd) },
          { id: "usdShare", header: "% amount", width: "minmax(56px,auto)", numeric: true, cell: (row) => part(row.usdShare) },
          { id: "largest", header: "Largest", width: "minmax(64px,auto)", numeric: true, cell: (row) => usd(row.largestUsd) },
        ];
        return {
          label: label("table"),
          caption: `Events by size over ${words}`,
          note: `A class includes its lower bound and leaves out its upper one. Every event of the window is counted. Source ${cite("classes", "size classes")}.`,
          figure: <ReportTable caption="Liquidations by size" columns={columns} rows={s.rows} rowId={(row) => String(row.fromUsd)} />,
        };
      }
      case "largest": {
        const l = facts.largest;
        if (!l) return null;
        const columns: DataTableColumn<LargestFacts>[] = [
          { id: "market", header: "Market", width: "minmax(0,1fr)", cell: (row) => <MarketName id={row.market} /> },
          { id: "side", header: "Side", width: "minmax(48px,auto)", cell: (row) => row.side },
          { id: "size", header: "Size", width: "minmax(64px,auto)", numeric: true, cell: (row) => usd(row.usd) },
          { id: "time", header: "Time, UTC", width: "minmax(112px,auto)", cell: (row) => timeUtc(row.timeMs) },
          { id: "fill", header: "Fill price", width: "minmax(72px,auto)", numeric: true, cell: (row) => formatMarketPrice(row.fillPx) },
          { id: "vsMark", header: "vs mark", width: "minmax(64px,auto)", numeric: true, cell: (row) => (row.vsMark === null ? null : formatPct(row.vsMark, { signed: true, decimals: 2 })) },
        ];
        return {
          label: label("table"),
          caption: `The ${formatCount(Math.min(REPORT_LARGEST, l.rows.length))} largest liquidations of ${words}`,
          note: `Ranked by our own table. vs mark is the fill price over the mark price. Source ${cite("top", "largest liquidations")}.`,
          figure: <ReportTable caption="The largest liquidations" columns={columns} rows={l.rows.slice(0, REPORT_LARGEST)} rowId={(row) => `${row.timeMs}:${row.user}:${row.market}:${row.usd}`} />,
        };
      }
      case "cascades": {
        const c = facts.cascades;
        if (!c) return null;
        const columns: DataTableColumn<CascadeFacts>[] = [
          { id: "minute", header: "Minute, UTC", width: "minmax(112px,1fr)", cell: (row) => timeUtc(row.startMs) },
          { id: "usd", header: "Liquidated", width: "minmax(72px,auto)", numeric: true, cell: (row) => usd(row.usd) },
          { id: "events", header: "Events", width: "minmax(56px,auto)", numeric: true, cell: (row) => formatCount(row.count) },
          { id: "longs", header: "Longs", width: "minmax(56px,auto)", numeric: true, cell: (row) => formatShare(row.longUsd, row.usd) },
          { id: "leader", header: "Top market", width: "minmax(80px,auto)", cell: (row) => (row.topMarket === null ? null : <MarketName id={row.topMarket} />) },
          { id: "leaderUsd", header: "Its amount", width: "minmax(64px,auto)", numeric: true, cell: (row) => usd(row.topMarketUsd) },
        ];
        return {
          label: label("table"),
          caption: `The busiest minutes of ${words}`,
          note: `Minutes that liquidated at least ${formatUsdAxis(c.floorUsd)}; at most ${formatCount(c.rows.length)} are listed. Source ${cite("cascades", "busiest minutes")}.`,
          figure: <ReportTable caption="The busiest minutes" columns={columns} rows={c.rows.slice(0, REPORT_MINUTES)} rowId={(row) => String(row.startMs)} />,
        };
      }
    }
  };

  // The chapters are drawn first, so the source numbers they cite are known before the list is printed.
  const drawn = model.chapters.map((chapter) => ({ chapter, figure: draw(chapter) })).filter((entry) => entry.figure !== null);
  const topMarkets = facts.markets?.rows.slice(0, REPORT_FIGURE_MARKETS) ?? null;
  const titleFigure = topMarkets ? (
    <ReportFigure label="Figure 1" caption={`Amount liquidated in ${words} by market, longs and shorts`} note={`Source ${cite("byMarket", "by market")}.`}>
      <RankBar
        caption="The markets with the most liquidated"
        head={["Market", "", "Liquidated", ""]}
        rows={topMarkets.map((row) => ({
          id: row.market,
          label: <MarketName id={row.market} />,
          segments: [
            { value: row.longUsd, tone: "down" as const },
            { value: row.shortUsd, tone: "up" as const },
          ],
          value: usd(row.usd),
          share: part(row.share),
        }))}
      />
      {LONGS_SHORTS_LEGEND}
    </ReportFigure>
  ) : facts.timeline ? (
    <ReportFigure label="Figure 1" caption={`Amount liquidated by period of ${stepWords(facts.timeline.stepMinutes)} over ${words}, longs and shorts`} note={`Source ${cite("chart", "timeline")}.`}>
      {timelineFigure(208)}
    </ReportFigure>
  ) : undefined;

  return (
    <PageSection className="space-y-0">
      <ReportSheet
        kicker="Perpetuals · Liquidations"
        title={model.title}
        deck={model.deck}
        readAt={new Date(readAt)}
        findings={drawn.map(({ chapter }) => ({ id: `report-${chapter.id}`, text: chapter.title }))}
        figure={titleFigure}
        sources={sources.list()}
      >
        {drawn.map(({ chapter, figure }, index) => (
          <div key={chapter.id}>
            {chapter.part && <h2 className="mt-12 text-[13px] font-semibold uppercase leading-5 tracking-[0.06em] text-text-tertiary">{chapter.part}</h2>}
            <ReportChapter
              id={`report-${chapter.id}`}
              n={index + 1}
              subject={chapter.subject}
              title={chapter.title}
              figure={figure ? <ReportFigure label={figure.label} caption={figure.caption} note={figure.note}>{figure.figure}</ReportFigure> : undefined}
            >
              <p>{chapter.text}</p>
            </ReportChapter>
          </div>
        ))}
        <section aria-label="Method" className="mt-10 grid grid-cols-[56px_minmax(0,1fr)] gap-x-10 border-t-2 border-text-primary pt-5 max-[900px]:grid-cols-1">
          <h3 className="col-start-2 mb-1 text-[15px] font-semibold leading-6 max-[900px]:col-start-1">Method</h3>
          <p className="col-start-2 max-w-[72ch] text-[14px] leading-[22px] text-text-secondary max-[900px]:col-start-1">{model.method}</p>
        </section>
      </ReportSheet>
    </PageSection>
  );
}
