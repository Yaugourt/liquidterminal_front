"use client";

import { useMemo, type ReactNode } from "react";
import { PageSection } from "@/components/common";
import { DayBars } from "@/components/socle/charts/DayBars";
import { FlowBars } from "@/components/socle/charts/FlowBars";
import { bucketSpan, StackedBars } from "@/components/socle/charts/StackedBars";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { MarketName } from "@/components/socle/DexTag";
import { Legend } from "@/components/socle/Legend";
import { TipFigure } from "@/components/socle/RowTip";
import { RankBar } from "@/components/socle/RankBar";
import { ReportChapter, ReportSheet, type ReportSource } from "@/components/socle/ReportSheet";
import { formatReadTime } from "@/lib/formatters/dateFormatting";
import { formatBasisPoints, formatCount, formatFundingYearPercent, formatMarketPrice, formatPct, formatShare, formatUsdAxis, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { MarketRow, PerpsOverview, PerpsSeries } from "@/services/perps";
import { categoryLabel } from "../labels";
import { changeCell } from "../panels/MovesPanel";
import { daySlots } from "../panels/RevenuePanel";
import { oldestReadAt } from "../useBlockPanel";
import { buildReportModel, type ChapterText } from "./model";

const usd = (value: number | null) => formatUsdFigure(value);
const cost = (bps: number | null) => formatBasisPoints(bps === null ? null : bps / 1e4, { decimals: 2, signed: false });
const nativeHip3 = (id: string) => (id.includes(":") ? ("hip3" as const) : ("native" as const));

/** A figure or a table of a chapter: its numbered caption, the drawing, and a note. */
function Figure({ label, caption, note, children }: { label: string; caption: string; note: ReactNode; children: ReactNode }) {
  return (
    <figure>
      <figcaption className="border-t-2 border-text-primary py-3 text-[15px] font-semibold leading-[22px]">
        <span className="mr-2 text-brand">{label}</span>
        {caption}
      </figcaption>
      {children}
      <p className="mt-2 text-[13px] leading-5 text-text-tertiary">{note}</p>
    </figure>
  );
}

const NATIVE_HIP3_LEGEND = (
  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[13px] leading-5 text-text-secondary">
    <Legend items={[{ label: "Native", tone: "native" }, { label: "HIP-3", tone: "hip3" }]} />
  </div>
);

/** A ranking of markets by one measure, on paper. */
function Ranking({ rows, measure, caption }: { rows: readonly MarketRow[]; measure: "volume" | "oi"; caption: string }) {
  return (
    <RankBar
      caption={caption}
      head={["Market", "", measure === "volume" ? "24h volume" : "Open interest"]}
      rows={rows.map((row) => {
        const value = measure === "volume" ? row.volume24hUsd : row.oiUsd;
        return { id: row.id, label: <MarketName id={row.id} />, segments: [{ value: value ?? 0, tone: nativeHip3(row.id) }], value: usd(value) };
      })}
    />
  );
}

function Table<T>({ caption, columns, rows, rowId }: { caption: string; columns: DataTableColumn<T>[]; rows: readonly T[]; rowId: (row: T) => string }) {
  return <DataTable caption={caption} rowHeight={30} columns={columns} rows={rows} rowId={rowId} />;
}

const marketColumn = <T extends { id: string }>(): DataTableColumn<T> => ({ id: "market", header: "Market", width: "minmax(0,1fr)", cell: (row) => <MarketName id={row.id} /> });

/**
 * The Report of the Overview: the same page written on paper, from the data the screen already holds
 * (no second read). The title is the strongest finding, the contents list the findings, each chapter
 * has its figure or table, then the method and the numbered sources with their read times.
 */
export function OverviewReport({ overview, series }: { overview: PerpsOverview; series: PerpsSeries | null }) {
  const model = useMemo(() => buildReportModel(overview, series), [overview, series]);
  const readAt = oldestReadAt(overview);
  if (readAt === null || model.chapters.length === 0) return null;

  // Source numbers are given in the order the sources are used, so the list never has a gap.
  const sources: ReportSource[] = [];
  const sourceNumber = (key: string, label: string): number => {
    const found = sources.findIndex((s) => s.label.startsWith(`${key}|`));
    if (found >= 0) return found + 1;
    sources.push({ n: sources.length + 1, label: `${key}|${label}` });
    return sources.length;
  };
  // A source whose data carries no read time (the fee history written before the back recorded it) is named without one.
  const readNote = (ms: number | null) => (ms === null || !Number.isFinite(ms) ? "" : `, read ${formatReadTime(ms, "stamp")}`);
  const hl = () => sourceNumber("hl", `Hyperliquid info API${readNote(overview.moves.readAt ?? overview.funding.readAt)}.`);
  const dexerReads = [overview.orderCost.readAt, overview.twapFlow.readAt, overview.largest.readAt].filter((v): v is number => v !== null);
  const dexer = () => sourceNumber("hd", `HypeDexer${readNote(dexerReads.length > 0 ? Math.min(...dexerReads) : null)}.`);
  const liq = () => sourceNumber("lq", `Liquid Terminal liquidations database${readNote(overview.liquidations.readAt)}.`);
  const lines = () => sourceNumber("ln", `Hyperliquid hourly prices and funding${readNote(series?.readAt.price ?? null)}.`);
  const fee = () => sourceNumber("fe", `Liquid Terminal fee history, sampled from HypeDexer every hour${readNote(overview.revenue.readAt)}.`);

  const ribbon = overview.ribbon.data;
  const largest = overview.largest.data;
  const moves = overview.moves.data;
  const funding = overview.funding.data;
  const categories = overview.categories.data;
  const dexes = overview.dexes.data;
  const orderCost = overview.orderCost.data;
  const liquidations = overview.liquidations.data;
  const twap = overview.twapFlow.data;
  const revenue = overview.revenue.data;

  const counters = { figure: 1, table: 0 };
  const label = (kind: "figure" | "table") => `${kind === "figure" ? "Figure" : "Table"} ${++counters[kind]}`;
  const t7 = series?.price.BTC?.t0 ?? null;

  const draw = (chapter: ChapterText): { label: string; caption: string; note: ReactNode; figure: ReactNode } | null => {
    switch (chapter.id) {
      case "volume":
        if (!ribbon) return null;
        return {
          label: label("figure"),
          caption: "The size of the market, as the first row of the screen shows it",
          note: `Tradable markets only: ${formatCount(dexes?.haltedMarkets ?? null)} halted or delisted HIP-3 markets are left out. Source ${hl()}.`,
          figure: (
            <Table
              caption="The size of the market"
              rows={[
                { id: "vol", measure: "Volume, 24 hours", total: usd(ribbon.volumeUsd.total), split: `native ${usd(ribbon.volumeUsd.native)} · HIP-3 ${usd(ribbon.volumeUsd.hip3)}` },
                { id: "oi", measure: "Open interest", total: usd(ribbon.oiUsd.total), split: `native ${usd(ribbon.oiUsd.native)} · HIP-3 ${usd(ribbon.oiUsd.hip3)}` },
                { id: "mk", measure: "Tradable markets", total: formatCount(ribbon.markets.total), split: `native ${formatCount(ribbon.markets.native)} · HIP-3 ${formatCount(ribbon.markets.hip3)}` },
                ...(ribbon.liquidations ? [{ id: "lq", measure: "Liquidated, 24 hours", total: usd(ribbon.liquidations.long.volumeUsd + ribbon.liquidations.short.volumeUsd), split: `longs ${usd(ribbon.liquidations.long.volumeUsd)} · shorts ${usd(ribbon.liquidations.short.volumeUsd)}` }] : []),
                ...(ribbon.twap ? [{ id: "tw", measure: "TWAP orders started, 24 hours", total: formatCount(ribbon.twap.started), split: `errors ${formatCount(ribbon.twap.errors.n)} · executed ${usd(ribbon.twap.executedUsd)}` }] : []),
              ]}
              rowId={(row) => row.id}
              columns={[
                { id: "measure", header: "Measure", width: "minmax(0,1fr)", cell: (row) => row.measure },
                { id: "total", header: "Total", width: "minmax(80px,auto)", numeric: true, cell: (row) => row.total },
                { id: "split", header: "Split", width: "minmax(0,1.6fr)", cell: (row) => row.split },
              ]}
            />
          ),
        };
      case "oi":
        if (!largest) return null;
        return {
          label: label("figure"),
          caption: `Open interest, the ${formatCount(largest.byOi.rows.length)} largest markets`,
          note: `Open interest in base units times the mark price. Source ${hl()}.`,
          figure: (
            <>
              <Ranking rows={largest.byOi.rows} measure="oi" caption="Open interest by market" />
              {NATIVE_HIP3_LEGEND}
            </>
          ),
        };
      case "prices":
        if (!moves) return null;
        return {
          label: label("table"),
          caption: `The five largest gains and drops in 24 hours, markets with ${formatUsdAxis(moves.floorUsd)} of volume or more`,
          note: `The 24-hour change compares the mark price with the price 24 hours earlier.${t7 ? ` The 7-day change runs from ${formatReadTime(t7, "stamp")} to the reading.` : ""} Sources ${hl()}${series ? `, ${lines()}` : ""}.`,
          figure: (
            <Table
              caption="Largest gains and drops"
              rows={[...moves.gainers, ...moves.losers]}
              rowId={(row) => row.id}
              columns={[
                marketColumn<MarketRow>(),
                { id: "price", header: "Price", width: "minmax(72px,auto)", numeric: true, cell: (row) => formatMarketPrice(row.markPx) },
                { id: "d1", header: "24h", width: "minmax(64px,auto)", numeric: true, cell: (row) => changeCell(row.chg24h) },
                { id: "d7", header: "7 days", width: "minmax(64px,auto)", numeric: true, cell: (row) => formatPct(row.chg7d, { signed: true, decimals: 2 }) },
                { id: "vol", header: "Volume", width: "minmax(72px,auto)", numeric: true, cell: (row) => usd(row.volume24hUsd) },
              ]}
            />
          ),
        };
      case "funding":
        if (!funding) return null;
        return {
          label: label("table"),
          caption: `The five highest and lowest funding rates, markets with ${formatUsdAxis(funding.floorUsd)} of open interest or more`,
          note: `Hourly rate times 8,760; premium in basis points. Funding is paid every hour. Source ${hl()}.`,
          figure: (
            <Table
              caption="Highest and lowest funding"
              rows={[...funding.highest, ...funding.lowest]}
              rowId={(row) => row.id}
              columns={[
                marketColumn<MarketRow>(),
                { id: "year", header: "Per year", width: "minmax(72px,auto)", numeric: true, cell: (row) => formatFundingYearPercent(row.fundingYr) },
                { id: "hour", header: "Hourly", width: "minmax(72px,auto)", numeric: true, cell: (row) => formatPct(row.fundingRate, { signed: true, decimals: 4 }) },
                { id: "premium", header: "Premium", width: "minmax(64px,auto)", numeric: true, cell: (row) => formatBasisPoints(row.premium) },
                { id: "oi", header: "OI", width: "minmax(72px,auto)", numeric: true, cell: (row) => usd(row.oiUsd) },
              ]}
            />
          ),
        };
      case "categories":
        if (!categories) return null;
        return {
          label: label("table"),
          caption: "Volume and open interest by category, 24 hours",
          note: `Categories as Hyperliquid lists them; native markets count as crypto. Source ${hl()}.`,
          figure: (
            <Table
              caption="Volume and open interest by category"
              rows={categories.list}
              rowId={(row) => row.key}
              columns={[
                { id: "name", header: "Category", width: "minmax(0,1fr)", cell: (row) => categoryLabel(row.key) },
                { id: "markets", header: "Markets", width: "minmax(64px,auto)", numeric: true, cell: (row) => formatCount(row.markets) },
                { id: "volume", header: "Volume", width: "minmax(72px,auto)", numeric: true, cell: (row) => usd(row.volumeUsd) },
                { id: "share", header: "Share", width: "minmax(56px,auto)", numeric: true, cell: (row) => formatShare(row.volumeShare, 1) },
                { id: "oi", header: "OI", width: "minmax(72px,auto)", numeric: true, cell: (row) => usd(row.oiUsd) },
              ]}
            />
          ),
        };
      case "liquidity": {
        if (!orderCost) return null;
        const minutes = orderCost.rows.map((row) => row.minutes).filter((m): m is number => m !== null);
        return {
          label: label("table"),
          caption: `Spread and cost of a market order, in basis points, the ${formatCount(orderCost.rows.length)} largest markets`,
          note: `Average of the current hour${minutes.length > 0 ? ` (${formatCount(Math.min(...minutes))} minutes recorded at the time of reading)` : ""}. Source ${dexer()}.`,
          figure: (
            <Table
              caption="Spread and order cost"
              rows={orderCost.rows}
              rowId={(row) => row.id}
              columns={[
                marketColumn<(typeof orderCost.rows)[number]>(),
                { id: "spread", header: "Spread", width: "minmax(56px,auto)", numeric: true, cell: (row) => cost(row.spreadBps) },
                { id: "c10k", header: "$10K", width: "minmax(56px,auto)", numeric: true, cell: (row) => cost(row.costBps.usd10k) },
                { id: "c100k", header: "$100K", width: "minmax(56px,auto)", numeric: true, cell: (row) => cost(row.costBps.usd100k) },
                { id: "c1m", header: "$1M", width: "minmax(56px,auto)", numeric: true, cell: (row) => cost(row.costBps.usd1m) },
              ]}
            />
          ),
        };
      }
      case "liquidations":
        if (!liquidations?.buckets) return null;
        return {
          label: label("figure"),
          caption: `Liquidations by ${formatCount(liquidations.bucketMinutes)} minutes, last 24 hours`,
          note: `Source ${liq()}.`,
          figure: (
            <>
              <StackedBars
                label="Liquidations by 30 minutes over 24 hours"
                height={208}
                buckets={liquidations.buckets.map((bucket) => ({ t: bucket.t, below: bucket.longUsd, above: bucket.shortUsd }))}
                tip={(bucket) => (
                  <>
                    <span className="block text-text-secondary">{bucketSpan(bucket.t, liquidations.bucketMinutes * 60_000)}</span>
                    <TipFigure label="Longs" value={usd(bucket.below)} tone="down" /> <TipFigure label="Shorts" value={usd(bucket.above)} tone="up" />
                  </>
                )}
              />
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[13px] leading-5 text-text-secondary">
                <Legend items={[{ label: "Longs liquidated", tone: "down" }, { label: "Shorts liquidated", tone: "up" }, { label: `${formatCount(liquidations.bucketMinutes)}-minute bars, UTC` }]} />
              </div>
            </>
          ),
        };
      case "twap":
        if (!twap) return null;
        return {
          label: label("figure"),
          caption: "Executed TWAP volume by market, finished and stopped orders, 24 hours",
          note: `Orders started since ${formatReadTime(twap.coverage.fromMs, "stamp")}. ${twap.coverage.complete ? "" : "The source holds part of the day only. "}Source ${dexer()}.`,
          figure: (
            <>
              <FlowBars
                caption="TWAP flow by market"
                rows={twap.top.map((row) => ({ id: row.id, sold: row.soldUsd, bought: row.boughtUsd }))}
                name={(row) => <MarketName id={row.id} />}
              />
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[13px] leading-5 text-text-secondary">
                <Legend items={[{ label: "Sold", tone: "down" }, { label: "Bought", tone: "up" }]} />
              </div>
            </>
          ),
        };
      case "caps":
        if (!dexes?.atCap) return null;
        return {
          label: label("figure"),
          caption: "Tradable markets at their open interest cap",
          note: `Tradable markets only. Source ${hl()}.`,
          figure: (
            <ul className="flex flex-wrap gap-2">
              {dexes.atCap.markets.map((id) => (
                <li key={id} className="rounded-[3px] border border-border-subtle px-2 py-1 text-[13px] leading-5">
                  <MarketName id={id} />
                </li>
              ))}
            </ul>
          ),
        };
      case "fees": {
        if (!revenue) return null;
        const { slots, byDay } = daySlots(revenue);
        return {
          label: label("figure"),
          caption: "Hyperliquid fees paid by UTC day, last 30 days",
          note: `Fees paid, not revenue to the protocol or to holders. Source ${fee()}.`,
          figure: (
            <DayBars
              label="Hyperliquid fees paid by UTC day over the last 30 days"
              slots={slots}
              height={200}
              tip={(slot) => <TipFigure label={slot.day} value={byDay.get(slot.day) ? usd(byDay.get(slot.day)?.fees ?? null) : "No reading"} />}
            />
          ),
        };
      }
    }
  };

  // The chapters are drawn first, so the source numbers they cite are known before the list is printed.
  const drawn = model.chapters.map((chapter) => ({ chapter, figure: draw(chapter) })).filter((entry) => entry.figure !== null);
  const titleFigure = largest ? (
    <Figure label="Figure 1" caption="The ten largest markets by 24-hour volume, native and HIP-3 together" note={`Source ${hl()}.`}>
      <Ranking rows={largest.byVolume.rows} measure="volume" caption="The ten largest markets by volume" />
      {NATIVE_HIP3_LEGEND}
    </Figure>
  ) : undefined;
  const finalSources = sources.map((source) => ({ ...source, label: source.label.slice(source.label.indexOf("|") + 1) }));

  return (
    <PageSection className="space-y-0">
      <ReportSheet
        kicker="Perpetuals · Overview"
        title={model.title}
        deck={model.deck}
        readAt={new Date(readAt)}
        findings={drawn.map(({ chapter }) => ({ id: `report-${chapter.id}`, text: chapter.title }))}
        figure={titleFigure}
        sources={finalSources}
      >
        {drawn.map(({ chapter, figure }, index) => (
          <div key={chapter.id}>
            {chapter.part && <h2 className="mt-12 text-[13px] font-semibold uppercase leading-5 tracking-[0.06em] text-text-tertiary">{chapter.part}</h2>}
            <ReportChapter
              id={`report-${chapter.id}`}
              n={index + 1}
              subject={chapter.subject}
              title={chapter.title}
              figure={figure ? <Figure label={figure.label} caption={figure.caption} note={figure.note}>{figure.figure}</Figure> : undefined}
            >
              <p>{chapter.text}</p>
            </ReportChapter>
          </div>
        ))}
        <section aria-label="Method" className="mt-10 grid grid-cols-[56px_minmax(0,1fr)] gap-x-10 border-t-2 border-text-primary pt-5 max-[900px]:grid-cols-1">
          <h3 className="col-start-2 mb-1 text-[15px] font-semibold leading-6 max-[900px]:col-start-1">Method</h3>
          <p className="col-start-2 max-w-[72ch] text-[14px] leading-[22px] text-text-secondary max-[900px]:col-start-1">
            Volume is the sum of each market&apos;s 24-hour volume, counted once per trade. Open interest is valued at the mark price. Price moves are weighted by volume and funding by open interest;
            when removing one market flips the sign of an average or moves it by more than half, the weighted median is the headline and the average is given with and without that market. Markets under
            {" "}{formatUsdAxis(moves?.floorUsd ?? 1e6)} of 24-hour volume are left out of the price moves, and markets under {formatUsdAxis(funding?.floorUsd ?? 1e6)} of open interest out of the funding lists. Liquidations exclude the
            liquidator rows that carry no amount and the rows that carry no side. Caps on open interest are read every few minutes. Open interest history exists at the source (native markets since 28 Jul
            2026, HIP-3 since 4 Nov 2026) but is not read on this page, so no change in open interest is shown. A figure that could not be read is left empty, never written as zero.
          </p>
        </section>
      </ReportSheet>
    </PageSection>
  );
}
