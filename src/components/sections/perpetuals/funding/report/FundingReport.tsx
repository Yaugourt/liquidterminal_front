"use client";

import { useMemo, type ReactNode } from "react";
import { PageSection } from "@/components/common";
import type { DataTableColumn } from "@/components/socle/DataTable";
import { MarketName } from "@/components/socle/DexTag";
import { RankBar } from "@/components/socle/RankBar";
import { ReportChapter, ReportSheet } from "@/components/socle/ReportSheet";
import { formatCount, formatFundingYear, formatFundingYearPercent, formatPct, formatPoints, formatShare, formatUsdAxis, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { Block, FundingHeatGrid, FundingPair, MarketRow, PerpsFunding } from "@/services/perps";
import { marketText } from "../../shared/labels";
import { createSourceList, marketColumn, ReportFigure, readNote, ReportTable } from "../../shared/report-parts";
import { heatBasisWords, heatTopRows } from "../heat-model";
import { AVERAGE_WINDOWS, basisWords, oldestRead, type PaidFacts, type SegmentFacts } from "../model";
import { HeatFigure } from "./HeatFigure";
import { buildFundingReport, historyBasis, REPORT_AVERAGES, REPORT_EXTREMES, REPORT_HEAT_ROWS, REPORT_PAID, REPORT_PAIRS, reportFacts, type ChapterText } from "./model";

const usd = (value: number | null) => formatUsdFigure(value);
const yr = (value: number | null) => formatFundingYearPercent(value);

/**
 * The Report of the Funding tab: the same page written on paper, from the answer the screen already holds (no
 * second read). The title is the strongest finding, the contents list the findings, each chapter has its table
 * or figure, then the method and the numbered sources with their read times. A block the answer could not give
 * leaves its chapter unwritten.
 */
export function FundingReport({ data, heat }: { data: PerpsFunding; heat: Block<FundingHeatGrid> | null }) {
  const facts = useMemo(() => reportFacts(data, heat), [data, heat]);
  const model = useMemo(() => buildFundingReport(data, facts), [data, facts]);
  const readAt = oldestRead(data);
  if (readAt === null || model.chapters.length === 0) return null;

  // Source numbers are given in the order the sources are first cited, so the list never has a gap.
  const sources = createSourceList();
  const live = (key: "headline" | "lists" | "paid" | "pairs" | "cuts", what: string) => sources.cite(key, `Hyperliquid, ${what}${readNote(data[key].readAt)}.`);
  const history = (key: "flips" | "averages", what: string) => {
    const basis = basisWords(historyBasis(data));
    return sources.cite(key, `Liquid Terminal, hourly table of funding rates (${basis ? basis.charAt(0).toLowerCase() + basis.slice(1) : "hourly rates"}), ${what}, with the markets from Hyperliquid${readNote(data[key].readAt)}.`);
  };
  const counters = { figure: 1, table: 0 };
  const label = (kind: "figure" | "table") => `${kind === "figure" ? "Figure" : "Table"} ${++counters[kind]}`;

  const draw = (chapter: ChapterText): { label: string; caption: string; note: ReactNode; figure: ReactNode } | null => {
    switch (chapter.id) {
      case "who": {
        const h = facts.headline;
        if (!h) return null;
        // Figure 1 already draws the count of markets by side: the table adds what each side pays in a day.
        const paid = facts.paid?.figures ?? null;
        const rows = [
          { id: "longs", side: "Longs pay", markets: h.longsPay, usd: paid?.longsPayUsd ?? null },
          { id: "shorts", side: "Shorts pay", markets: h.shortsPay, usd: paid?.shortsPayUsd ?? null },
          { id: "zero", side: "At zero", markets: h.atZero, usd: 0 },
        ];
        const total = h.markets;
        return {
          label: label("table"),
          caption: "Markets by the side that pays funding, and what that side pays in a day",
          note: `Markets with a funding rate: ${formatCount(total)}. Funding is paid every hour. Paid per day: hourly rate times open interest at the mark price times 24, approximate. Source ${live("headline", "market contexts of every DEX")}.`,
          figure: (
            <ReportTable
              caption="Markets by the side that pays funding"
              rows={rows}
              rowId={(row) => row.id}
              columns={[
                { id: "side", header: "Side", width: "minmax(0,1fr)", cell: (row) => row.side },
                { id: "markets", header: "Markets", width: "minmax(64px,auto)", numeric: true, cell: (row) => formatCount(row.markets) },
                { id: "share", header: "Share", width: "minmax(56px,auto)", numeric: true, cell: (row) => formatShare(row.markets, total) },
                { id: "usd", header: "Paid per day", width: "minmax(80px,auto)", numeric: true, cell: (row) => usd(row.usd) },
              ]}
            />
          ),
        };
      }
      case "typical": {
        const h = facts.headline;
        if (!h) return null;
        const rows = [
          { id: "all", scope: "All markets", markets: h.markets, head: h.head, other: h.other },
          ...(h.native ? [{ id: "native", scope: "Native", markets: h.native.markets, head: h.native.value, other: h.native.other }] : []),
          ...(h.hip3 ? [{ id: "hip3", scope: "HIP-3", markets: h.hip3.markets, head: h.hip3.value, other: h.hip3.other }] : []),
        ];
        const lead = h.headKind === "med" ? "Median" : "Average";
        return {
          label: label("table"),
          caption: `${lead} funding rate, weighted by open interest, annualized`,
          note: `Every tradable market counts, each by its open interest. ${h.influencer && h.effectPts !== null ? `Removing ${marketText(h.influencer.id)} moves the average by ${formatPoints(h.effectPts, { signed: true })} points. ` : ""}Source ${live("headline", "market contexts of every DEX")}.`,
          figure: (
            <ReportTable
              caption="Funding rate by scope"
              rows={rows}
              rowId={(row) => row.id}
              columns={[
                { id: "scope", header: "Scope", width: "minmax(0,1fr)", cell: (row) => row.scope },
                { id: "markets", header: "Markets", width: "minmax(64px,auto)", numeric: true, cell: (row) => formatCount(row.markets) },
                { id: "head", header: lead, width: "minmax(64px,auto)", numeric: true, cell: (row) => yr(row.head) },
                { id: "other", header: h.headKind === "med" ? "Average" : "Median", width: "minmax(64px,auto)", numeric: true, cell: (row) => yr(row.other) },
              ]}
            />
          ),
        };
      }
      case "dollars": {
        const p = facts.paid;
        if (!p) return null;
        const columns: DataTableColumn<PaidFacts>[] = [
          marketColumn<PaidFacts>(),
          { id: "pays", header: "Pays", width: "minmax(56px,auto)", cell: (row) => (row.payer === "longs" ? "Longs" : "Shorts") },
          { id: "usd", header: "Paid per day", width: "minmax(80px,auto)", numeric: true, cell: (row) => usd(row.usd) },
        ];
        return {
          label: label("table"),
          caption: `The ${formatCount(Math.min(REPORT_PAID, p.rows.length))} markets where funding moves the most dollars in a day`,
          note: `Hourly rate times open interest at the mark price times 24. Approximate: Hyperliquid settles on the oracle price. Source ${live("paid", "market contexts of every DEX")}.`,
          figure: <ReportTable caption="Funding paid per day" columns={columns} rows={p.rows.slice(0, REPORT_PAID)} rowId={(row) => row.id} />,
        };
      }
      case "extremes": {
        const lists = data.lists.data;
        if (!lists) return null;
        return {
          label: label("table"),
          caption: `Highest and lowest funding rates, markets with ${formatUsdAxis(lists.floorUsd)} of open interest or more`,
          note: `Hourly rate times 8,760. Source ${live("lists", "market contexts of every DEX")}.`,
          figure: (
            // Highest and lowest are two tables, each headed by what it lists.
            <>
              {(["highest", "lowest"] as const).map((side) => (
                <ReportTable
                  key={side}
                  caption={side === "highest" ? "Highest funding" : "Lowest funding"}
                  columns={[
                    { ...marketColumn<MarketRow>(), header: side === "highest" ? "Highest" : "Lowest" },
                    { id: "year", header: "Per year", width: "minmax(72px,auto)", numeric: true, cell: (row) => yr(row.fundingYr) },
                    { id: "hour", header: "Hourly", width: "minmax(72px,auto)", numeric: true, cell: (row) => formatPct(row.fundingRate, { signed: true, decimals: 4 }) },
                    { id: "oi", header: "Open interest", width: "minmax(80px,auto)", numeric: true, cell: (row) => usd(row.oiUsd) },
                  ]}
                  rows={lists[side].slice(0, REPORT_EXTREMES)}
                  rowId={(row) => row.id}
                />
              ))}
            </>
          ),
        };
      }
      case "changed": {
        const flips = data.flips.data;
        if (!flips) return null;
        const rows = flips.windows["7d"].rows;
        return {
          label: label("table"),
          caption: "Markets that changed side in 7 days",
          note: `${formatCount(flips.windows["7d"].count)} markets changed side in 7 days and ${formatCount(flips.windows["24h"].count)} in 24 hours, of ${formatCount(flips.windows["7d"].qualified)} with a history. From is the rate of the first hour with a value, To the rate of the last. Source ${history("flips", "sign changes")}.`,
          figure: (
            <ReportTable
              caption="Markets that changed side in 7 days"
              columns={[
                marketColumn<(typeof rows)[number]>(),
                { id: "from", header: "From · yr", width: "minmax(72px,auto)", numeric: true, cell: (row) => formatFundingYear(row.from) },
                { id: "to", header: "To · yr", width: "minmax(72px,auto)", numeric: true, cell: (row) => formatFundingYear(row.to) },
                { id: "oi", header: "Open interest", width: "minmax(80px,auto)", numeric: true, cell: (row) => usd(row.oiUsd) },
              ]}
              rows={rows}
              rowId={(row) => row.id}
            />
          ),
        };
      }
      case "averages": {
        const a = facts.averages;
        if (!a) return null;
        const rows = a.rows.slice(0, REPORT_AVERAGES);
        return {
          label: label("table"),
          caption: `Average funding of the ${formatCount(rows.length)} largest markets that have a history, annualized`,
          note: `Average of the hourly rates over the window; a dash marks a window with less than 80% of its hours read. ${formatCount(a.rows.length)} of ${formatCount(a.markets)} markets have a figure. Source ${history("averages", "averages")}.`,
          figure: (
            <ReportTable
              caption="Average funding by market"
              columns={[
                marketColumn<(typeof rows)[number]>(),
                ...AVERAGE_WINDOWS.map((span): DataTableColumn<(typeof rows)[number]> => ({ id: span.value, header: span.label, width: "minmax(72px,auto)", numeric: true, cell: (row) => yr(row.cells[span.value].avgYr) })),
              ]}
              rows={rows}
              rowId={(row) => row.id}
            />
          ),
        };
      }
      case "hours": {
        const grid = facts.heat;
        if (!grid) return null;
        const top = heatTopRows(grid.figures, REPORT_HEAT_ROWS);
        const basis = heatBasisWords(grid.figures.basis);
        return {
          label: label("figure"),
          caption: `Hourly funding of the ${formatCount(top.rows.length)} largest markets that have a rate, over 14 days`,
          note: `One cell is one market and one hour (UTC), the largest open interest first. Ink: longs pay; blue: shorts pay; the stronger the cell, the larger the rate, up to 100% a year. An empty cell is an hour with no rate. Source ${sources.cite("heat", `Liquid Terminal, hourly table of funding rates (${basis ? basis.toLowerCase() : "hourly rates"}), the ${formatCount(grid.figures.rows.length)} markets with the most open interest, with the markets from Hyperliquid${readNote(grid.readAt)}.`)}.`,
          figure: <HeatFigure figures={top} />,
        };
      }
      case "segments": {
        const dex = facts.dex;
        if (!dex) return null;
        const rows: Array<SegmentFacts & { group: string }> = [...dex.map((row) => ({ ...row, group: "DEX" })), ...(facts.category ?? []).map((row) => ({ ...row, group: "Category" }))];
        return {
          label: label("table"),
          caption: "Median funding rate and share of markets where longs pay, by DEX and by category",
          note: `Weighted by open interest, annualized. Source ${live("cuts", "market contexts of every DEX and categories")}.`,
          figure: (
            <ReportTable
              caption="Funding by DEX and category"
              columns={[
                { id: "segment", header: "Segment", width: "minmax(0,1fr)", cell: (row) => `${row.label}${row.group === "Category" ? " (category)" : ""}` },
                { id: "markets", header: "Markets", width: "minmax(64px,auto)", numeric: true, cell: (row) => formatCount(row.markets) },
                { id: "oi", header: "Open interest", width: "minmax(80px,auto)", numeric: true, cell: (row) => usd(row.oiUsd) },
                { id: "median", header: "Median", width: "minmax(64px,auto)", numeric: true, cell: (row) => yr(row.median) },
                { id: "longs", header: "Longs pay", width: "minmax(64px,auto)", numeric: true, cell: (row) => formatShare(row.longsShare, 1) },
              ]}
              rows={rows}
              rowId={(row) => `${row.group}:${row.key}`}
            />
          ),
        };
      }
      case "pairs": {
        const pairs = data.pairs.data;
        if (!pairs) return null;
        const rows = pairs.rows.slice(0, REPORT_PAIRS);
        const columns: DataTableColumn<FundingPair>[] = [
          { id: "asset", header: "Asset", width: "minmax(56px,.6fr)", cell: (row) => row.ticker },
          { id: "high", header: "Higher", width: "minmax(80px,1fr)", cell: (row) => <MarketName id={row.high.id} /> },
          { id: "highYr", header: "Per year", width: "minmax(64px,auto)", numeric: true, cell: (row) => yr(row.high.fundingYr) },
          { id: "low", header: "Lower", width: "minmax(80px,1fr)", cell: (row) => <MarketName id={row.low.id} /> },
          { id: "lowYr", header: "Per year", width: "minmax(64px,auto)", numeric: true, cell: (row) => yr(row.low.fundingYr) },
          { id: "gap", header: "Gap · pts", width: "minmax(64px,auto)", numeric: true, cell: (row) => formatPoints(row.gapYr) },
          { id: "thin", header: "Thinner side", width: "minmax(80px,auto)", numeric: true, cell: (row) => usd(row.thinOiUsd) },
        ];
        return {
          label: label("table"),
          caption: "Assets listed on two DEXs or more, pairs with both sides at the floor first",
          note: `Gap: the higher rate minus the lower, in points of annual funding. Thinner side: the smaller open interest of the two. ${formatCount(rows.length)} of ${formatCount(pairs.rows.length)} pairs listed. Source ${live("pairs", "market contexts of every DEX")}.`,
          figure: <ReportTable caption="The same asset on several DEXs" columns={columns} rows={rows} rowId={(row) => row.ticker} />,
        };
      }
    }
  };

  // The chapters are drawn first, so the source numbers they cite are known before the list is printed.
  const drawn = model.chapters.map((chapter) => ({ chapter, figure: draw(chapter) })).filter((entry) => entry.figure !== null);
  const h = facts.headline;
  const titleFigure = h ? (
    <ReportFigure label="Figure 1" caption="Markets by the side that pays funding" note={`Source ${live("headline", "market contexts of every DEX")}.`}>
      <RankBar
        caption="Markets by the side that pays funding"
        head={["Side", "", "Markets", ""]}
        rows={[
          { id: "longs", label: "Longs pay", segments: [{ value: h.longsPay, tone: "native" as const }], value: formatCount(h.longsPay), share: formatShare(h.longsPay, h.markets) },
          { id: "shorts", label: "Shorts pay", segments: [{ value: h.shortsPay, tone: "muted" as const }], value: formatCount(h.shortsPay), share: formatShare(h.shortsPay, h.markets) },
          { id: "zero", label: "At zero", segments: [{ value: h.atZero, tone: "muted" as const }], value: formatCount(h.atZero), share: formatShare(h.atZero, h.markets) },
        ]}
      />
    </ReportFigure>
  ) : undefined;

  return (
    <PageSection className="space-y-0">
      <ReportSheet
        kicker="Perpetuals · Funding"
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
            <ReportChapter id={`report-${chapter.id}`} n={index + 1} subject={chapter.subject} title={chapter.title} figure={figure ? <ReportFigure label={figure.label} caption={figure.caption} note={figure.note}>{figure.figure}</ReportFigure> : undefined}>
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
