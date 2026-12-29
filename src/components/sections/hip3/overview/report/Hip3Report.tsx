"use client";

import { useMemo, type ReactNode } from "react";
import { PageSection } from "@/components/common";
import type { DataTableColumn } from "@/components/socle/DataTable";
import { splitMarketId } from "@/components/socle/DexTag";
import { Legend } from "@/components/socle/Legend";
import { RankBar } from "@/components/socle/RankBar";
import { ReportChapter, ReportSheet } from "@/components/socle/ReportSheet";
import { formatCount, formatUsdFigure, truncateAddress } from "@/lib/formatters/numberFormatting";
import type { Hip3ByDexRow, Hip3HaltedRow, Hip3Overview, Hip3Share } from "@/services/hip3";
import type { NewMarketVolume } from "@/services/hip3/new-market-volume";
import type { OffHours } from "@/services/hip3/off-hours";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { marketText } from "../../../perpetuals/shared/labels";
import { createSourceList, readNote, ReportFigure, ReportTable, ReportWaiting } from "../../../perpetuals/shared/report-parts";
import { bpText, changeText, dateText, instantText, pctText, signedBpText, spanText } from "../../shared/labels";
import { CollateralValue } from "../../shared/CollateralValue";
import { activeRows, auctionReadMs, dexTitle, haltedHas, recordedSince, windowWords } from "../model";
import { candleChapters } from "../candles/chapters";
import { buildHip3Report, reportReadAt, type Hip3Chapter } from "./model";
import { mixRows, mixView, SHARE_GAP_TEXT, shareView } from "../shareModel";

const hype = (value: number) => (Number.isInteger(value) ? formatCount(value) : value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));

/** The legend of the one colour of the ranking figure. */
const HIP3_LEGEND = (
  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[13px] leading-5 text-text-secondary">
    <Legend items={[{ label: "HIP-3", tone: "hip3" }]} />
  </div>
);

const usd = (value: number | null) => (value === null ? <NoData reason="This figure is not read" /> : formatUsdFigure(value));
const share = (value: number | null) => (value === null ? <NoData reason="There is nothing to share" /> : pctText(value));

/**
 * The Report of the HIP-3 Overview: the same page written on paper, from the answer the screen already holds (no second
 * read). The title is the strongest finding, the contents list the findings, each chapter has its table, then the
 * method and the numbered sources with their read times. A block that was not read leaves its chapter unwritten.
 */
export function Hip3Report({ data, share: overTime = null, offHours, newMarket, onRetry }: { data: Hip3Overview; share?: Hip3Share | null; offHours: OffHours | null; newMarket: NewMarketVolume | null; onRetry: () => void }) {
  const model = useMemo(() => buildHip3Report(data, overTime), [data, overTime]);
  const readAt = reportReadAt(data, overTime);
  if (model.chapters.length === 0 || readAt === null) return <ReportWaiting failed={false} onRetry={onRetry} loadingText="No HIP-3 figure to report" />;

  const sources = createSourceList();
  const liveSource = () => sources.cite("contexts", `Hyperliquid, perpetual contexts of each HIP-3 DEX and of the native markets${readNote(data.glance.readAt)}.`);
  const feesSource = () => sources.cite("fees", `HypeDexer, fees and trades of the HIP-3 markets${readNote(data.glance.readAt)}.`);
  const historySource = () => sources.cite("history", `Liquid Terminal, daily history of volume and open interest stored by the service${readNote(data.history.readAt)}.`);
  const auctionSource = () => sources.cite("auction", `Hyperliquid, deploy auction status${readNote(data.auction.readAt)}.`);
  const regsSource = () => sources.cite("registrations", `Liquid Terminal, registrations of HIP-3 markets${readNote(data.registrations.readAt)}.`);
  const hourlySource = () => sources.cite("hourly", `Liquid Terminal, hourly record of every perp market, last hour of each UTC day${readNote(overTime?.share.readAt ?? null)}.`);
  const categorySource = () => sources.cite("categories", `Hyperliquid, category list of the perp markets${readNote(overTime?.mix.readAt ?? null)}.`);
  const counters = { figure: 1, table: 0 };
  const label = (kind: "figure" | "table") => `${kind === "figure" ? "Figure" : "Table"} ${++counters[kind]}`;

  const g = data.glance.data;
  const rows = data.byDex.data ? activeRows(data.byDex.data.rows) : [];
  const history = data.history.data;
  const gap = data.oracleGap.data;
  const auction = data.auction.data;
  const halted = data.halted.data?.rows ?? [];
  const regs = data.registrations.data;

  const draw = (chapter: Hip3Chapter): { label: string; caption: string; note: ReactNode; figure: ReactNode } | null => {
    switch (chapter.id) {
      case "size": {
        if (!g || g.volumeUsd === null || g.oiUsd === null || g.native.volumeUsd === null || g.native.oiUsd === null || g.native.marketsLive === null) return null;
        const allVolume = g.volumeUsd + g.native.volumeUsd;
        const allOi = g.oiUsd + g.native.oiUsd;
        type Line = { id: string; name: string; live: number; volume: number; vShare: number; oi: number; oShare: number };
        const lines: Line[] = [
          { id: "all", name: "All perps", live: g.markets.live + g.native.marketsLive, volume: allVolume, vShare: 1, oi: allOi, oShare: 1 },
          { id: "native", name: "Native", live: g.native.marketsLive, volume: g.native.volumeUsd, vShare: g.native.volumeUsd / allVolume, oi: g.native.oiUsd, oShare: g.native.oiUsd / allOi },
          { id: "hip3", name: "HIP-3", live: g.markets.live, volume: g.volumeUsd, vShare: g.volumeUsd / allVolume, oi: g.oiUsd, oShare: g.oiUsd / allOi },
        ];
        const columns: DataTableColumn<Line>[] = [
          { id: "perimeter", header: "Perimeter", width: "minmax(80px,1fr)", cell: (l) => l.name },
          { id: "live", header: "Live markets", width: "minmax(80px,auto)", numeric: true, cell: (l) => formatCount(l.live) },
          { id: "volume", header: "24h volume", width: "minmax(84px,auto)", numeric: true, cell: (l) => formatUsdFigure(l.volume) },
          { id: "vshare", header: "Share", width: "minmax(56px,auto)", numeric: true, cell: (l) => pctText(l.vShare) },
          { id: "oi", header: "Open interest", width: "minmax(92px,auto)", numeric: true, cell: (l) => formatUsdFigure(l.oi) },
          { id: "oshare", header: "Share", width: "minmax(56px,auto)", numeric: true, cell: (l) => pctText(l.oShare) },
        ];
        return {
          label: label("table"),
          caption: "Volume and open interest, HIP-3 and native markets",
          note: `Live markets only. The shares are of all perps. Source ${liveSource()}.`,
          figure: <ReportTable caption="Volume and open interest, HIP-3 and native markets" columns={columns} rows={lines} rowId={(l) => l.id} />,
        };
      }
      case "share": {
        const block = overTime?.share.data;
        if (!block) return null;
        const view = shareView(block);
        // The last day and the same weekday of each week before it, latest first.
        const lines = view.days.map((day, i) => ({ day, i })).filter(({ i }) => (view.days.length - 1 - i) % 7 === 0).reverse();
        const cell = (value: number | null, i: number, measure: "volume" | "openInterest") =>
          value === null ? <NoData reason={SHARE_GAP_TEXT[block[measure].gap[i] ?? "not_sampled"]} /> : pctText(value);
        const columns: DataTableColumn<(typeof lines)[number]>[] = [
          { id: "day", header: "UTC day", width: "minmax(100px,1fr)", cell: (l) => dateText(l.day) },
          { id: "volume", header: "Share of volume", width: "minmax(112px,auto)", numeric: true, cell: (l) => cell(view.volume[l.i], l.i, "volume") },
          { id: "oi", header: "Share of open interest", width: "minmax(148px,auto)", numeric: true, cell: (l) => cell(view.oi[l.i], l.i, "openInterest") },
        ];
        return {
          label: label("table"),
          caption: "HIP-3 share of all perps, week by week",
          note: `The same weekday of each week. Source ${hourlySource()}.`,
          figure: <ReportTable caption="HIP-3 share of all perps, week by week" columns={columns} rows={lines} rowId={(l) => l.day} />,
        };
      }
      case "mix": {
        const block = overTime?.mix.data;
        if (!block) return null;
        const view = mixView(block);
        const lines = mixRows(view);
        if (view.last === null) return null;
        const before = view.before === null ? null : view.days[view.before];
        const columns: DataTableColumn<(typeof lines)[number]>[] = [
          { id: "category", header: "Category", width: "minmax(96px,1fr)", cell: (l) => l.label },
          { id: "volume", header: "24h volume", width: "minmax(84px,auto)", numeric: true, cell: (l) => formatUsdFigure(l.volumeUsd) },
          { id: "share", header: "Share", width: "minmax(56px,auto)", numeric: true, cell: (l) => pctText(l.share) },
          ...(before
            ? [{ id: "before", header: `Share on ${dateText(before)}`, width: "minmax(132px,auto)", numeric: true, cell: (l: (typeof lines)[number]) => (l.shareBefore === null ? <NoData reason="That day cannot be compared" /> : pctText(l.shareBefore)) }]
            : []),
        ];
        return {
          label: label("table"),
          caption: `Perp volume by category, ${dateText(view.days[view.last])}`,
          note: `Today's category list, also for the earlier day.${lines.some((l) => l.key === "other") ? " Other: HIP-3 markets Hyperliquid lists in no category." : ""} Sources ${hourlySource()} and ${categorySource()}.`,
          figure: <ReportTable caption="Perp volume by category" columns={columns} rows={lines} rowId={(l) => l.key} />,
        };
      }
      case "history": {
        if (!history) return null;
        type Line = { id: string; name: string; total: number | null; change: number | null; last: number | null };
        const lines: Line[] = history.dexes
          .filter((dex) => dex.volumeUsd.length > 0)
          .map((dex) => ({ id: dex.dex, name: `${dex.dex}${dex.status === "halted" ? ", halted" : ""}`, total: dex.figures.volume.totalUsd, change: dex.figures.volume.last7VsPrev7, last: dex.figures.volume.lastDay?.volumeUsd ?? null }))
          .sort((a, b) => (b.total ?? 0) - (a.total ?? 0));
        const all = history.total.figures.volume;
        lines.push({ id: "all", name: "All DEXs", total: all.totalUsd, change: all.last7VsPrev7, last: all.lastDay?.volumeUsd ?? null });
        const columns: DataTableColumn<Line>[] = [
          { id: "dex", header: "DEX", width: "minmax(96px,1fr)", cell: (l) => l.name },
          { id: "total", header: `${windowWords(history.range)}`, width: "minmax(84px,auto)", numeric: true, cell: (l) => usd(l.total) },
          { id: "change", header: "Last 7 days", width: "minmax(76px,auto)", numeric: true, cell: (l) => (l.change === null ? <NoData reason="It needs 14 recorded days" /> : changeText(l.change)) },
          { id: "last", header: "Last full day", width: "minmax(92px,auto)", numeric: true, cell: (l) => usd(l.last) },
        ];
        const since = recordedSince(history);
        return {
          label: label("table"),
          caption: `Daily volume by DEX, ${windowWords(history.range)} to ${all.lastDay ? dateText(all.lastDay.day) : "the last full day"}`,
          note: `Last 7 days: the change against the 7 days before. A day is a UTC day and its volume the rolling 24 hours at its end; the day in progress is left out.${since ? ` Recorded since ${dateText(since)}.` : ""} Source ${historySource()}.`,
          figure: <ReportTable caption="Daily volume by DEX" columns={columns} rows={lines} rowId={(l) => l.id} />,
        };
      }
      case "dexs": {
        const columns: DataTableColumn<Hip3ByDexRow>[] = [
          { id: "dex", header: "DEX", width: "minmax(56px,1fr)", cell: (r) => r.dex },
          { id: "live", header: "Live markets", width: "minmax(92px,auto)", numeric: true, cell: (r) => `${formatCount(r.markets.live)} of ${formatCount(r.markets.listed)}` },
          { id: "volume", header: "24h volume", width: "minmax(84px,auto)", numeric: true, cell: (r) => usd(r.volumeUsd) },
          { id: "vshare", header: "Share", width: "minmax(56px,auto)", numeric: true, cell: (r) => share(r.volumeShare) },
          { id: "oi", header: "Open interest", width: "minmax(92px,auto)", numeric: true, cell: (r) => usd(r.oiUsd) },
          { id: "oshare", header: "Share", width: "minmax(56px,auto)", numeric: true, cell: (r) => share(r.oiShare) },
        ];
        return {
          label: label("table"),
          caption: "The active DEXs by 24 hour volume",
          note: `Live markets only. Source ${liveSource()}.`,
          figure: <ReportTable caption="The active DEXs by 24 hour volume" columns={columns} rows={rows} rowId={(r) => r.dex} />,
        };
      }
      case "oracle": {
        if (!gap) return null;
        const dexes = gap.dexes.filter((dex) => dex.compared > 0);
        type Line = (typeof dexes)[number];
        const columns: DataTableColumn<Line>[] = [
          { id: "dex", header: "DEX", width: "minmax(72px,1fr)", cell: (l) => l.dex },
          { id: "median", header: "Median, bp", width: "minmax(72px,auto)", numeric: true, cell: (l) => (l.medianBp === null ? <NoData reason="No market has a gap" /> : bpText(l.medianBp)) },
          { id: "weighted", header: "Weighted, bp", width: "minmax(84px,auto)", numeric: true, cell: (l) => (l.weighted.head === null ? <NoData reason="No market has a gap" /> : bpText(l.weighted.head)) },
          { id: "over", header: `Over ${formatCount(gap.thresholdBp)} bp`, width: "minmax(72px,auto)", numeric: true, cell: (l) => formatCount(l.over.count) },
          { id: "widest", header: "Widest market, bp", width: "minmax(132px,auto)", cell: (l) => (l.widest ? `${splitMarketId(l.widest.market).name} ${signedBpText(l.widest.gapBp)}` : <NoData reason="No market has a gap" />) },
        ];
        return {
          label: label("table"),
          caption: "Gap between mark and oracle by DEX, in basis points",
          note: `Absolute gap of each live market. Over ${formatCount(gap.thresholdBp)} bp holds ${formatUsdFigure(gap.all.over.oiUsd)} of open interest in all. Weighted by open interest in dollars; where one market moves the average, the weighted median. Source ${liveSource()}.`,
          figure: <ReportTable caption="Oracle gap by DEX" columns={columns} rows={dexes} rowId={(l) => l.dex} />,
        };
      }
      case "auction": {
        if (!auction) return null;
        type Line = { id: string; name: string; value: ReactNode };
        const readMs = auctionReadMs(auction);
        const lines: Line[] = [
          ...(auction.status === "open" && auction.priceAtReadHype !== null ? [{ id: "price", name: `Price at the read, ${instantText(readMs)}`, value: `${hype(auction.priceAtReadHype)} HYPE` }] : []),
          { id: "start", name: `Start, ${instantText(auction.slot.startsAt)}`, value: `${hype(auction.slot.startGasHype)} HYPE` },
          { id: "floor", name: "Floor", value: `${hype(auction.slot.floorHype)} HYPE` },
          { id: "end", name: `End, ${instantText(auction.slot.endsAt)}`, value: auction.status === "open" ? `${spanText(auction.timeLeftAtReadS)} after the read` : auction.status },
          ...(auction.lastCleared ? [{ id: "last", name: `Last slot that found a taker, ended ${dateText(auction.lastCleared.endedAt)}`, value: `${hype(auction.lastCleared.priceHype)} HYPE` }] : []),
        ];
        const columns: DataTableColumn<Line>[] = [
          { id: "name", header: "Deploy auction", width: "minmax(200px,1fr)", cell: (l) => l.name },
          { id: "value", header: "Value", width: "minmax(120px,auto)", numeric: true, cell: (l) => l.value },
        ];
        return {
          label: label("table"),
          caption: "The deploy auction at the read",
          note: `The price at the read is the rule of the auction applied at ${instantText(readMs)}; it is not a running price. Source ${auctionSource()}.`,
          figure: <ReportTable caption="The deploy auction at the read" columns={columns} rows={lines} rowId={(l) => l.id} />,
        };
      }
      case "halted": {
        const withSince = haltedHas(halted, "haltedSince");
        const withCreated = haltedHas(halted, "createdAt");
        const columns: DataTableColumn<Hip3HaltedRow>[] = [
          { id: "dex", header: "DEX", width: "minmax(96px,1fr)", cell: (r) => dexTitle(r) },
          { id: "markets", header: "Markets", width: "minmax(64px,auto)", numeric: true, cell: (r) => formatCount(r.marketsListed) },
          { id: "collateral", header: "Collateral", width: "minmax(84px,auto)", cell: (r) => <CollateralValue collateral={r.collateral} notRead="The collateral is not read" /> },
          ...(withSince ? [{ id: "since", header: "Halted since", width: "minmax(100px,auto)", numeric: true, cell: (r: Hip3HaltedRow) => (r.haltedSince === null ? <NoData reason="The service did not see this DEX stop" /> : dateText(r.haltedSince)) }] : []),
          ...(withCreated ? [{ id: "created", header: "Created", width: "minmax(100px,auto)", numeric: true, cell: (r: Hip3HaltedRow) => (r.createdAt === null ? <NoData reason="No registration of this DEX with its settings is on record" /> : dateText(r.createdAt)) }] : []),
        ];
        return {
          label: label("table"),
          caption: "The halted DEXs",
          note: `Created: the first registration of the DEX that carries its settings. Sources ${liveSource()} and ${regsSource()}.`,
          figure: <ReportTable caption="The halted DEXs" columns={columns} rows={halted} rowId={(r) => r.dex} />,
        };
      }
      case "registrations": {
        if (!regs) return null;
        type Line = (typeof regs.latest)[number];
        const columns: DataTableColumn<Line>[] = [
          { id: "date", header: "Date", width: "minmax(150px,auto)", cell: (l) => instantText(l.time) },
          { id: "market", header: "Market", width: "minmax(96px,1fr)", cell: (l) => marketText(l.market) },
          { id: "by", header: "Signed by", width: "minmax(120px,auto)", cell: (l) => <span title={l.user}>{truncateAddress(l.user)}</span> },
        ];
        return {
          label: label("table"),
          caption: "The latest registered markets",
          note: `Successful registrations, the latest first. Source ${regsSource()}.`,
          figure: <ReportTable caption="The latest registered markets" columns={columns} rows={regs.latest} rowId={(l) => l.hash} />,
        };
      }
    }
  };

  // The chapters are drawn first, so the source numbers they cite are known before the list is printed.
  const drawn: { chapter: { id: string; subject: string; title: string; text: string }; figure: ReturnType<typeof draw> }[] = model.chapters.map((chapter) => ({ chapter, figure: draw(chapter) })).filter((entry) => entry.figure !== null);
  drawn.push(...candleChapters(offHours, newMarket, sources.cite, () => label("table")));
  const titleFigure =
    rows.length > 0 ? (
      <ReportFigure label="Figure 1" caption="The active DEXs by 24 hour volume" note={`Live markets only. Source ${liveSource()}.${g && g.fees.usd !== null ? ` Fees are the totals of HypeDexer (source ${feesSource()}).` : ""}`}>
        <RankBar
          caption="Active HIP-3 DEXs by 24 hour volume"
          head={["DEX", "", "24h volume", "Share"]}
          rows={rows.map((row) => ({ id: row.dex, label: row.dex, segments: [{ value: row.volumeUsd ?? 0, tone: "hip3" as const }], value: usd(row.volumeUsd), share: row.volumeShare === null ? undefined : pctText(row.volumeShare) }))}
        />
        {HIP3_LEGEND}
      </ReportFigure>
    ) : undefined;

  return (
    <PageSection className="space-y-0">
      <ReportSheet
        kicker="HIP-3 · Overview"
        title={model.title}
        deck={model.deck}
        readAt={new Date(readAt)}
        findings={drawn.map(({ chapter }) => ({ id: `report-${chapter.id}`, text: chapter.title }))}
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
