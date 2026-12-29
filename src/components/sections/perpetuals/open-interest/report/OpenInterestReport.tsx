"use client";

import { useMemo, type ReactNode } from "react";
import { PageSection } from "@/components/common";
import type { DataTableColumn } from "@/components/socle/DataTable";
import { MarketName } from "@/components/socle/DexTag";
import { RankBar } from "@/components/socle/RankBar";
import { ReportChapter, ReportSheet } from "@/components/socle/ReportSheet";
import { formatCount, formatRatio, formatShare, formatShareFine, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { OiCapRow, OiMarketRow, OiMoverRow, OiSplitRow, PerpsOi, PerpsOiHistory } from "@/services/perps";
import { capUsedCell, changeCell } from "../../shared/cells";
import { hourText } from "../../shared/labels";
import { createSourceList, marketColumn, NATIVE_HIP3_LEGEND, nativeHip3, ReportFigure, readNote, ReportTable, ReportWaiting } from "../../shared/report-parts";
import { oldestRead, windowWords } from "../model";
import { buildOiReport, historyMarketsWords, REPORT_LARGEST, REPORT_MOVERS, reportFacts, type ChapterText } from "./model";

const usd = (value: number | null) => formatUsdFigure(value);

/**
 * The Report of the Open interest tab: the same page written on paper, from the answer the screen already holds
 * and the group history it has read (no second read). The title is the strongest finding, the contents list the
 * findings, each chapter has its table or figure, then the method and the numbered sources with their read times.
 * A block the answer could not give leaves its chapter unwritten.
 */
export function OpenInterestReport({ data, history, onRetry }: { data: PerpsOi; history: PerpsOiHistory | null; onRetry: () => void }) {
  const facts = useMemo(() => reportFacts(data, history), [data, history]);
  const model = useMemo(() => buildOiReport(data, facts), [data, facts]);
  const readAt = oldestRead(data);
  // No block gives a figure: a short line, not a blank page.
  if (readAt === null || model.chapters.length === 0) return <ReportWaiting failed={false} onRetry={onRetry} loadingText="No market has an open interest" />;

  // Source numbers are given in the order the sources are first cited, so the list never has a gap.
  const sources = createSourceList();
  const live = (key: "ribbon" | "byDex" | "byCategory" | "concentration" | "atCap" | "markets", what: string) => sources.cite(key, `Hyperliquid, ${what}${readNote(data[key].readAt)}.`);
  const hourly = (key: "movers" | "split" | "history", what: string, at: number | null) => sources.cite(key, `Liquid Terminal, hourly table of open interest, ${what}, with the markets from Hyperliquid${readNote(at)}.`);
  const counters = { figure: 1, table: 0 };
  const label = (kind: "figure" | "table") => `${kind === "figure" ? "Figure" : "Table"} ${++counters[kind]}`;

  const draw = (chapter: ChapterText): { label: string; caption: string; note: ReactNode; figure: ReactNode } | null => {
    switch (chapter.id) {
      case "total": {
        const r = facts.ribbon;
        if (!r) return null;
        const rows = [
          { id: "all", scope: "All tradable", group: r.all },
          ...(r.native ? [{ id: "native", scope: "Native", group: r.native }] : []),
          ...(r.hip3 ? [{ id: "hip3", scope: "HIP-3", group: r.hip3 }] : []),
        ];
        return {
          label: label("table"),
          caption: "Open interest, volume and turnover by perimeter",
          note: `Open interest is the open positions times the mark price. ${r.skipped > 0 ? `${formatCount(r.skipped)} markets without an open interest are left out. ` : ""}Source ${live("ribbon", "market contexts of every DEX")}.`,
          figure: (
            <ReportTable
              caption="Open interest by perimeter"
              rows={rows}
              rowId={(row) => row.id}
              columns={[
                { id: "scope", header: "Perimeter", width: "minmax(0,1fr)", cell: (row) => row.scope },
                { id: "markets", header: "Markets", width: "minmax(56px,auto)", numeric: true, cell: (row) => formatCount(row.group.markets) },
                { id: "oi", header: "Open interest", width: "minmax(80px,auto)", numeric: true, cell: (row) => usd(row.group.oiUsd) },
                { id: "share", header: "Share", width: "minmax(56px,auto)", numeric: true, cell: (row) => (row.id === "all" ? formatShare(1, 1) : formatShare(row.group.share, 1)) },
                { id: "volume", header: "24h volume", width: "minmax(80px,auto)", numeric: true, cell: (row) => usd(row.group.volumeUsd) },
                { id: "turnover", header: "Volume / OI", width: "minmax(72px,auto)", numeric: true, cell: (row) => formatRatio(row.group.volumeOverOi) },
              ]}
            />
          ),
        };
      }
      case "concentration": {
        const c = facts.concentration;
        if (!c) return null;
        const cumulative = c.cumulative.map((row) => ({ id: `k${row.k}`, label: row.k === 1 ? "1 market" : `${formatCount(row.k)} markets`, native: row.native, hip3: row.hip3, oiUsd: row.oiUsd, share: row.share }));
        return {
          label: label("table"),
          caption: "Share of the open interest held by the largest markets, and by size",
          note: `Each market counts once. Source ${live("concentration", "market contexts of every DEX")}.`,
          figure: (
            <>
              <ReportTable
                caption="Open interest held by the largest markets"
                rows={cumulative}
                rowId={(row) => row.id}
                columns={[
                  { id: "label", header: "Largest markets", width: "minmax(0,1fr)", cell: (row) => row.label },
                  { id: "native", header: "Native", width: "minmax(56px,auto)", numeric: true, cell: (row) => formatCount(row.native) },
                  { id: "hip3", header: "HIP-3", width: "minmax(56px,auto)", numeric: true, cell: (row) => formatCount(row.hip3) },
                  { id: "oi", header: "Open interest", width: "minmax(80px,auto)", numeric: true, cell: (row) => usd(row.oiUsd) },
                  { id: "share", header: "Share", width: "minmax(56px,auto)", numeric: true, cell: (row) => formatShare(row.share, 1, { decimals: 1 }) },
                ]}
              />
              <ReportTable
                caption="Markets by size of their open interest"
                rows={c.classes}
                rowId={(row) => row.key}
                columns={[
                  { id: "label", header: "Size of a market", width: "minmax(0,1fr)", cell: (row) => row.label },
                  { id: "markets", header: "Markets", width: "minmax(56px,auto)", numeric: true, cell: (row) => formatCount(row.markets) },
                  { id: "oi", header: "Open interest", width: "minmax(80px,auto)", numeric: true, cell: (row) => usd(row.oiUsd) },
                  { id: "share", header: "Share", width: "minmax(56px,auto)", numeric: true, cell: (row) => formatShare(row.share, 1, { decimals: 1 }) },
                ]}
              />
            </>
          ),
        };
      }
      case "largest": {
        const rows = (data.markets.data?.rows ?? []).slice(0, REPORT_LARGEST);
        if (rows.length === 0) return null;
        const columns: DataTableColumn<OiMarketRow>[] = [
          marketColumn<OiMarketRow>(),
          { id: "oi", header: "Open interest", width: "minmax(80px,auto)", numeric: true, cell: (row) => usd(row.oiUsd) },
          { id: "share", header: "Share", width: "minmax(56px,auto)", numeric: true, cell: (row) => formatShareFine(row.share, 1) },
          { id: "volume", header: "24h volume", width: "minmax(80px,auto)", numeric: true, cell: (row) => usd(row.volume24hUsd) },
          { id: "turnover", header: "Volume / OI", width: "minmax(72px,auto)", numeric: true, cell: (row) => formatRatio(row.volumeOverOi) },
          { id: "cap", header: "Cap used", absent: "No cap in dollars: Hyperliquid publishes none for a native market", width: "minmax(64px,auto)", numeric: true, cell: (row) => capUsedCell(row.atCap, row.capUsedPct) },
        ];
        return {
          label: label("table"),
          caption: `The ${formatCount(rows.length)} largest markets by open interest`,
          note: `Cap used: open interest over the cap in dollars of a HIP-3 market; "At cap" for a market Hyperliquid lists at its cap. Source ${live("markets", "market contexts of every DEX")}.`,
          figure: <ReportTable caption="The largest markets by open interest" columns={columns} rows={rows} rowId={(row) => row.id} />,
        };
      }
      case "history": {
        const h = facts.history;
        if (!h) return null;
        const f = h.figures;
        const rows = [
          { id: "last", what: "Last hour", value: f.last },
          { id: "high", what: "Highest", value: f.highest },
          { id: "low", what: "Lowest", value: f.lowest },
          { id: "first", what: "First hour", value: f.first },
        ];
        return {
          label: label("table"),
          caption: `Hourly open interest of ${h.scope === "all" ? "all markets with a history" : h.scope === "native" ? "native markets with a history" : "HIP-3 markets with a history"}, over ${windowWords(h.hours)}`,
          note: `The line sums ${historyMarketsWords(h)}. ${f.change === null ? "" : `Last over first: ${formatShare(f.last && f.first ? f.last.value - f.first.value : null, f.first?.value ?? null, { decimals: 1 })} of the first hour. `}Source ${hourly("history", "hourly values", h.readAt)}.`,
          figure: (
            <ReportTable
              caption="Hourly open interest over the window"
              rows={rows}
              rowId={(row) => row.id}
              columns={[
                { id: "what", header: "Hour", width: "minmax(0,1fr)", cell: (row) => row.what },
                { id: "oi", header: "Open interest", width: "minmax(80px,auto)", numeric: true, cell: (row) => usd(row.value?.value ?? null) },
                { id: "time", header: "UTC", width: "minmax(120px,auto)", numeric: true, cell: (row) => (row.value ? hourText(row.value.time) : null) },
              ]}
            />
          ),
        };
      }
      case "split": {
        const s = facts.split;
        if (!s) return null;
        const money = (value: number) => formatUsdFigure(value, { signed: true });
        const columns: DataTableColumn<OiSplitRow>[] = [
          marketColumn<OiSplitRow>(),
          { id: "positions", header: "Positions", width: "minmax(72px,auto)", numeric: true, cell: (row) => money(row.positionsUsd) },
          { id: "price", header: "Price", width: "minmax(72px,auto)", numeric: true, cell: (row) => money(row.priceUsd) },
          { id: "delta", header: "Change · $", width: "minmax(72px,auto)", numeric: true, cell: (row) => money(row.deltaUsd) },
        ];
        return {
          label: label("table"),
          caption: "Largest changes of open interest over 24 hours, split into positions and price",
          note: `Largest changes in dollars first. Source ${hourly("split", "units and mark prices a day back", data.split?.readAt ?? null)}.`,
          figure: <ReportTable caption="Change of open interest from positions and from price" columns={columns} rows={s.rows} rowId={(row) => row.id} />,
        };
      }
      case "movers": {
        const m = facts.movers;
        if (!m) return null;
        const rows = [...m.up.slice(0, REPORT_MOVERS).map((row) => ({ ...row, side: "Rise" })), ...m.down.slice(0, REPORT_MOVERS).map((row) => ({ ...row, side: "Fall" }))];
        const columns: DataTableColumn<OiMoverRow & { side: string }>[] = [
          marketColumn<OiMoverRow & { side: string }>(),
          { id: "side", header: "Side", width: "minmax(48px,auto)", cell: (row) => row.side },
          { id: "oi", header: "Open interest", width: "minmax(80px,auto)", numeric: true, cell: (row) => usd(row.oiUsd) },
          { id: "delta", header: "Change · $", width: "minmax(72px,auto)", numeric: true, cell: (row) => formatUsdFigure(row.deltaUsd, { signed: true }) },
          { id: "change", header: "24h", width: "minmax(64px,auto)", numeric: true, cell: (row) => changeCell(row.change) },
        ];
        return {
          label: label("table"),
          caption: "Largest rises and falls of open interest over 24 hours",
          note: `The first ${formatCount(Math.min(REPORT_MOVERS, m.up.length))} rows are the rises, the rest the falls. Source ${hourly("movers", "changes over 24 hours", data.movers.readAt)}.`,
          figure: <ReportTable caption="Largest moves of open interest" columns={columns} rows={rows} rowId={(row) => `${row.side}:${row.id}`} />,
        };
      }
      case "where": {
        const d = facts.dex;
        if (!d) return null;
        const rows = [
          ...d.rows.map((row) => ({ id: `dex:${row.dex}`, group: "DEX", label: row.label, markets: row.markets, oiUsd: row.oiUsd, share: row.share, turnover: row.volumeOverOi })),
          ...(facts.category?.rows ?? []).map((row) => ({ id: `cat:${row.key}`, group: "Category", label: row.label, markets: row.markets, oiUsd: row.oiUsd, share: row.share, turnover: row.volumeOverOi })),
        ];
        return {
          label: label("table"),
          caption: "Open interest by DEX and by category",
          note: `Volume over open interest uses the 24 hour volume of the group. ${facts.dex?.halted ? `${formatCount(facts.dex.halted)} halted DEXs hold no tradable market. ` : ""}Source ${live("byDex", "market contexts of every DEX")}${facts.category ? ` and ${live("byCategory", "categories")}` : ""}.`,
          figure: (
            <ReportTable
              caption="Open interest by DEX and category"
              rows={rows}
              rowId={(row) => row.id}
              columns={[
                { id: "label", header: "Segment", width: "minmax(0,1fr)", cell: (row) => `${row.label}${row.group === "Category" ? " (category)" : ""}` },
                { id: "markets", header: "Markets", width: "minmax(56px,auto)", numeric: true, cell: (row) => formatCount(row.markets) },
                { id: "oi", header: "Open interest", width: "minmax(80px,auto)", numeric: true, cell: (row) => usd(row.oiUsd) },
                { id: "share", header: "Share", width: "minmax(56px,auto)", numeric: true, cell: (row) => formatShareFine(row.share, 1) },
                { id: "turnover", header: "Volume / OI", width: "minmax(72px,auto)", numeric: true, cell: (row) => formatRatio(row.turnover) },
              ]}
            />
          ),
        };
      }
      case "caps": {
        const c = facts.caps;
        if (!c) return null;
        const columns: DataTableColumn<OiCapRow>[] = [
          marketColumn<OiCapRow>(),
          { id: "used", header: "Used", absent: "No cap in dollars: Hyperliquid publishes none for a native market", width: "minmax(64px,auto)", numeric: true, cell: (row) => capUsedCell(row.atCap, row.capUsedPct) },
          { id: "oi", header: "Open interest", width: "minmax(80px,auto)", numeric: true, cell: (row) => usd(row.oiUsd) },
          { id: "cap", header: "Cap", absent: "No cap in dollars: Hyperliquid publishes none for a native market", width: "minmax(72px,auto)", numeric: true, cell: (row) => usd(row.capUsd) },
          { id: "room", header: "Room left", width: "minmax(72px,auto)", numeric: true, cell: (row) => usd(row.roomUsd) },
        ];
        return {
          label: label("table"),
          caption: "Markets at their open interest cap, then the HIP-3 markets closest to theirs",
          note: `Room left is the cap minus the open interest. Source ${live("atCap", "open interest caps and market contexts")}.`,
          figure: <ReportTable caption="Markets at or closest to their cap" columns={columns} rows={c.rows} rowId={(row) => row.id} />,
        };
      }
    }
  };

  // The chapters are drawn first, so the source numbers they cite are known before the list is printed.
  const drawn = model.chapters.map((chapter) => ({ chapter, figure: draw(chapter) })).filter((entry) => entry.figure !== null);
  const top = (data.markets.data?.rows ?? []).slice(0, 10);
  const titleFigure =
    top.length > 0 ? (
      <ReportFigure label="Figure 1" caption="The ten largest markets by open interest, native and HIP-3 together" note={`Source ${live("markets", "market contexts of every DEX")}.`}>
        <RankBar
          caption="The ten largest markets by open interest"
          head={["Market", "", "Open interest", ""]}
          rows={top.map((row) => ({ id: row.id, label: <MarketName id={row.id} />, segments: [{ value: row.oiUsd ?? 0, tone: nativeHip3(row.id) }], value: usd(row.oiUsd) }))}
        />
        {NATIVE_HIP3_LEGEND}
      </ReportFigure>
    ) : undefined;

  return (
    <PageSection className="space-y-0">
      <ReportSheet
        kicker="Perpetuals · Open interest"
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
