"use client";

import { useMemo, type ReactNode } from "react";
import { PageSection } from "@/components/common";
import { type DataTableColumn } from "@/components/socle/DataTable";
import { MarketName } from "@/components/socle/DexTag";
import { RankBar } from "@/components/socle/RankBar";
import { ReportChapter, ReportSheet } from "@/components/socle/ReportSheet";
import { formatCount, formatFundingYearPercent, formatMarketPrice, formatShare, formatUsdAxis, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { MarketRow, MarketsResponse } from "@/services/perps";
import { AtCapTag, changeCell } from "../../shared/cells";
import { categoryLabel, hasOtherCategory, OTHER_CATEGORY_NOTE } from "../../shared/labels";
import { createSourceList, marketColumn, NATIVE_HIP3_LEGEND, nativeHip3, readNote, ReportFigure, ReportRanking, ReportTable } from "../../shared/report-parts";
import { MOVE_FLOOR_USD, REPORT_MARKETS } from "../model";
import { oldestOf } from "../useMarketsPanel";
import { buildMarketsReport, reportFacts, type ChapterText } from "./model";

const usd = (value: number | null) => formatUsdFigure(value);

/**
 * The Report of the Markets tab: the same page written on paper, from the rows the screen already holds
 * (no second read). The title is the strongest finding, the contents list the findings, each chapter has
 * its table or figure, then the method and the numbered sources with their read times.
 */
export function MarketsReport({ data }: { data: MarketsResponse }) {
  const facts = useMemo(() => reportFacts(data), [data]);
  const model = useMemo(() => buildMarketsReport(data, facts), [data, facts]);
  const readAt = oldestOf(data.readAt, data.capsReadAt, data.categoriesReadAt);
  if (readAt === null || model.chapters.length === 0) return null;

  // Source numbers are given in the order the sources are first cited, so the list never has a gap.
  const sources = createSourceList();
  const hl = () => sources.cite("hl", `Hyperliquid info API${readNote(data.readAt)}.`);
  const categoriesSource = () => sources.cite("categories", `Hyperliquid info API (market categories)${readNote(data.categoriesReadAt)}.`);
  const capsSource = () => sources.cite("caps", `Hyperliquid info API (open interest caps)${readNote(data.capsReadAt)}.`);

  const { glance: g, byVolume: sorted, brackets: bands, moves: mv, categories: cats, leverage: lv, caps } = facts;
  const total = g.volume.total;
  const counters = { figure: 1, table: 0 };
  const label = (kind: "figure" | "table") => `${kind === "figure" ? "Figure" : "Table"} ${++counters[kind]}`;
  const floor = formatUsdAxis(MOVE_FLOOR_USD);

  const draw = (chapter: ChapterText): { label: string; caption: string; note: ReactNode; figure: ReactNode } | null => {
    switch (chapter.id) {
      case "size": {
        const rows = [
          { id: "markets", measure: "Tradable markets", total: formatCount(g.markets.total), split: `native ${formatCount(g.markets.native)} · HIP-3 ${formatCount(g.markets.hip3)}` },
          { id: "volume", measure: "Volume, 24 hours", total: usd(g.volume.total), split: `native ${usd(g.volume.native)} · HIP-3 ${usd(g.volume.hip3)}` },
          { id: "oi", measure: "Open interest", total: usd(g.oi.total), split: `native ${usd(g.oi.native)} · HIP-3 ${usd(g.oi.hip3)}` },
          { id: "active", measure: `Markets with ${floor}+ volume`, total: formatCount(g.active.atLeast), split: `${formatShare(g.active.atLeast, g.markets.total)} of the markets` },
        ];
        return {
          label: label("table"),
          caption: "Tradable markets, their 24-hour volume and their open interest",
          note: `Tradable markets only: halted and delisted markets are left out. Source ${hl()}.`,
          figure: (
            <ReportTable
              caption="Tradable markets, volume and open interest"
              rows={rows}
              rowId={(row) => row.id}
              columns={[
                { id: "measure", header: "Measure", width: "minmax(0,1fr)", cell: (row) => row.measure },
                { id: "total", header: "Total", width: "minmax(80px,auto)", numeric: true, cell: (row) => row.total },
                { id: "split", header: "Split", width: "minmax(0,1.6fr)", cell: (row) => row.split },
              ]}
            />
          ),
        };
      }
      case "concentration":
        return {
          label: label("table"),
          caption: "Markets and volume by size of 24-hour volume",
          note: `Brackets of 24-hour volume; each market counts once. Source ${hl()}.`,
          figure: (
            <ReportTable
              caption="Markets and volume by size of 24-hour volume"
              rows={bands}
              rowId={(row) => row.label}
              columns={[
                { id: "bracket", header: "24-hour volume", width: "minmax(0,1fr)", cell: (row) => row.label },
                { id: "markets", header: "Markets", width: "minmax(64px,auto)", numeric: true, cell: (row) => formatCount(row.markets.length) },
                { id: "ofMarkets", header: "Of markets", width: "minmax(72px,auto)", numeric: true, cell: (row) => formatShare(row.markets.length, bands.reduce((sum, band) => sum + band.markets.length, 0), { decimals: 1 }) },
                { id: "volume", header: "Volume", width: "minmax(72px,auto)", numeric: true, cell: (row) => usd(row.volumeUsd) },
                { id: "share", header: "Share", width: "minmax(56px,auto)", numeric: true, cell: (row) => formatShare(row.volumeUsd, total, { decimals: 1 }) },
              ]}
            />
          ),
        };
      case "largest": {
        const columns: DataTableColumn<MarketRow>[] = [
          marketColumn<MarketRow>(),
          { id: "volume", header: "Volume", width: "minmax(72px,auto)", numeric: true, cell: (row) => usd(row.volume24hUsd) },
          { id: "oi", header: "Open interest", width: "minmax(72px,auto)", numeric: true, cell: (row) => usd(row.oiUsd) },
          { id: "price", header: "Price", width: "minmax(72px,auto)", numeric: true, cell: (row) => formatMarketPrice(row.markPx) },
          { id: "change", header: "24h", width: "minmax(64px,auto)", numeric: true, cell: (row) => changeCell(row.chg24h) },
          { id: "funding", header: "Funding · yr", width: "minmax(72px,auto)", numeric: true, cell: (row) => formatFundingYearPercent(row.fundingYr) },
          { id: "leverage", header: "Max lev.", width: "minmax(56px,auto)", numeric: true, cell: (row) => (row.maxLeverage === null ? null : `${row.maxLeverage}x`) },
        ];
        return {
          label: label("table"),
          caption: `The ${formatCount(Math.min(REPORT_MARKETS, sorted.length))} largest markets by 24-hour volume`,
          note: `Open interest in base units times the mark price. Funding is the hourly rate times 8,760. Source ${hl()}.`,
          figure: <ReportTable caption="The largest markets by 24-hour volume" columns={columns} rows={sorted.slice(0, REPORT_MARKETS)} rowId={(row) => row.id} />,
        };
      }
      case "prices": {
        // Gains and drops are two tables, each headed by what it lists, so a rise never reads as part of the drops.
        const moveColumns = (head: string): DataTableColumn<(typeof mv.gainers)[number]>[] => [
          { id: "market", header: head, width: "minmax(0,1fr)", cell: (row) => <MarketName id={row.id} /> },
          { id: "price", header: "Price", width: "minmax(72px,auto)", numeric: true, cell: (row) => formatMarketPrice(row.markPx) },
          { id: "change", header: "24h", width: "minmax(64px,auto)", numeric: true, cell: (row) => changeCell(row.chg24h) },
          { id: "volume", header: "Volume", width: "minmax(72px,auto)", numeric: true, cell: (row) => usd(row.volume24hUsd) },
        ];
        return {
          label: label("table"),
          caption: `The ${formatCount(mv.gainers.length)} largest gains, then the ${formatCount(mv.losers.length)} largest drops, in 24 hours, markets with ${floor} of volume or more`,
          note: `The 24-hour change compares the mark price with the price 24 hours earlier. Source ${hl()}.`,
          figure: (
            <>
              <ReportTable caption="Largest gains in 24 hours" rows={mv.gainers} rowId={(row) => row.id} columns={moveColumns("Largest gains")} />
              <ReportTable caption="Largest drops in 24 hours" rows={mv.losers} rowId={(row) => row.id} columns={moveColumns("Largest drops")} />
            </>
          ),
        };
      }
      case "categories": {
        if (!cats) return null;
        return {
          label: label("table"),
          caption: "Markets, volume and open interest by category, 24 hours",
          note: `Categories as Hyperliquid lists them; native markets count as crypto.${hasOtherCategory(cats.list) ? ` ${OTHER_CATEGORY_NOTE}.` : ""} Move: volume weighted, markets with ${floor} of volume or more. Source ${categoriesSource()}.`,
          figure: (
            <ReportTable
              caption="Markets, volume and open interest by category"
              rows={cats.list}
              rowId={(row) => row.key}
              columns={[
                { id: "category", header: "Category", width: "minmax(0,1fr)", cell: (row) => categoryLabel(row.key) },
                { id: "markets", header: "Markets", width: "minmax(64px,auto)", numeric: true, cell: (row) => formatCount(row.markets) },
                { id: "volume", header: "Volume", width: "minmax(72px,auto)", numeric: true, cell: (row) => usd(row.volumeUsd) },
                { id: "share", header: "Share", width: "minmax(56px,auto)", numeric: true, cell: (row) => formatShare(row.volumeUsd, total) },
                { id: "oi", header: "Open interest", width: "minmax(72px,auto)", numeric: true, cell: (row) => usd(row.oiUsd) },
                { id: "move", header: "Move", absent: "No market of this group has both a 24h move and $1M of volume", width: "minmax(64px,auto)", numeric: true, cell: (row) => changeCell(row.move) },
              ]}
            />
          ),
        };
      }
      case "leverage":
        return {
          label: label("table"),
          caption: "Markets, volume and open interest by maximum leverage",
          note: `The highest leverage Hyperliquid allows on each market; the tiers for large positions are on each market page. Source ${hl()}.`,
          figure: (
            <ReportTable
              caption="Markets, volume and open interest by maximum leverage"
              rows={lv.list}
              rowId={(row) => String(row.leverage)}
              columns={[
                { id: "leverage", header: "Max leverage", width: "minmax(0,1fr)", cell: (row) => `${row.leverage}x` },
                { id: "markets", header: "Markets", width: "minmax(64px,auto)", numeric: true, cell: (row) => formatCount(row.markets) },
                { id: "native", header: "Native", width: "minmax(56px,auto)", numeric: true, cell: (row) => formatCount(row.native) },
                { id: "hip3", header: "HIP-3", width: "minmax(56px,auto)", numeric: true, cell: (row) => formatCount(row.hip3) },
                { id: "volume", header: "Volume", width: "minmax(72px,auto)", numeric: true, cell: (row) => usd(row.volumeUsd) },
                { id: "oi", header: "Open interest", width: "minmax(72px,auto)", numeric: true, cell: (row) => usd(row.oiUsd) },
              ]}
            />
          ),
        };
      case "caps": {
        if (!caps) return null;
        return {
          label: label("figure"),
          caption: "Markets at their open interest cap, then the HIP-3 markets that use the most of theirs",
          note: `The cap of a HIP-3 market is in dollars. Source ${capsSource()}.`,
          figure: (
            <>
              <RankBar
                caption="Open interest cap used"
                max={100}
                head={["Market", "", "Used", "Cap"]}
                rows={caps.list.map((row) => ({
                  id: row.id,
                  label: <MarketName id={row.id} />,
                  segments: [{ value: row.atCap === true ? 100 : (row.capUsedPct ?? 0), tone: nativeHip3(row.id) }],
                  value: row.atCap === true ? <AtCapTag /> : formatShare(row.capUsedPct, 100),
                  share: row.capUsd === null ? "" : usd(row.capUsd),
                }))}
              />
              {NATIVE_HIP3_LEGEND}
            </>
          ),
        };
      }
    }
  };

  // The chapters are drawn first, so the source numbers they cite are known before the list is printed.
  const drawn = model.chapters.map((chapter) => ({ chapter, figure: draw(chapter) })).filter((entry) => entry.figure !== null);
  const titleFigure = (
    <ReportFigure label="Figure 1" caption="The ten largest markets by 24-hour volume, native and HIP-3 together" note={`Source ${hl()}.`}>
      <ReportRanking rows={facts.top10} measure="volume" caption="The ten largest markets by volume" />
      {NATIVE_HIP3_LEGEND}
    </ReportFigure>
  );

  return (
    <PageSection className="space-y-0">
      <ReportSheet
        kicker="Perpetuals · Markets"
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
