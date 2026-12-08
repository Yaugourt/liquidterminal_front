"use client";

import { useMemo, type ReactNode } from "react";
import { PageSection } from "@/components/common";
import type { DataTableColumn } from "@/components/socle/DataTable";
import { MarketName } from "@/components/socle/DexTag";
import { Legend } from "@/components/socle/Legend";
import { RankBar } from "@/components/socle/RankBar";
import { ReportChapter, ReportSheet } from "@/components/socle/ReportSheet";
import { formatDuration } from "@/lib/formatters/dateFormatting";
import { formatCount, formatShare, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { PerpsOrderFlow, TwapTopRow } from "@/services/perps";
import { resultCell } from "../../shared/cells";
import { marketHref } from "../../shared/labels";
import { createSourceList, readNote, ReportFigure, ReportTable, ReportWaiting } from "../../shared/report-parts";
import { Wallet } from "../../shared/Wallet";
import { ExecutedTag, LiquidationTag, SideCell } from "../cells";
import { closedWords, DEFAULT_CLOSED_WINDOW, floorWords, oldestRead, timeCell, tradeRows, fillClass, type RunningRow, type StatusRow, type TradeRow } from "../model";
import { buildOrderFlowReport, REPORT_MARKETS, REPORT_RUNNING, REPORT_TRADES, reportFacts, type ChapterText } from "./model";

const usd = (value: number | null) => formatUsdFigure(value);

/** The two sides of a drawing, named under it. */
const SIDES_LEGEND = (
  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[13px] leading-5 text-text-secondary">
    <Legend items={[{ label: "Buy", tone: "native" }, { label: "Sell", tone: "muted" }]} />
  </div>
);

/**
 * The Report of the Order flow tab: the same page written on paper, from the one answer the screen already holds (no
 * second read). The title is the strongest finding, the contents list the findings, each chapter has its table or
 * figure, then the method, which says what a large trade is, since when the trades are held and how a running TWAP's
 * executed amount is known, and the numbered sources with their read times. A block that was not read, or the daily
 * result while it is off, leaves its chapter unwritten.
 */
export function OrderFlowReport({ data, onRetry }: { data: PerpsOrderFlow; onRetry: () => void }) {
  const facts = useMemo(() => reportFacts(data), [data]);
  const model = useMemo(() => buildOrderFlowReport(data, facts), [data, facts]);
  const readAt = oldestRead(data);
  if (readAt === null || model.chapters.length === 0) return <ReportWaiting failed={false} onRetry={onRetry} loadingText="No order flow to report" />;

  const sources = createSourceList();
  const twapSource = () => sources.cite("twap", `HypeDexer, TWAP orders of the last 24 hours${readNote(data.twap.readAt)}.`);
  const runningSource = () => sources.cite("running", `HypeDexer, running TWAP orders, with the mid prices of Hyperliquid${readNote(data.running.readAt)}.`);
  const fillsSource = () => sources.cite("fills", `HypeDexer, large trades held by Liquid Terminal${readNote(data.fills.readAt)}.`);
  const closedSource = () => sources.cite("closed", `HypeDexer, closed trades${readNote(data.closed.readAt)}.`);
  const pnlSource = () => sources.cite("pnl", `HypeDexer, realized result by day${readNote(data.pnl.readAt)}.`);
  const counters = { figure: 1, table: 0 };
  const label = (kind: "figure" | "table") => `${kind === "figure" ? "Figure" : "Table"} ${++counters[kind]}`;

  const draw = (chapter: ChapterText): { label: string; caption: string; note: ReactNode; figure: ReactNode } | null => {
    switch (chapter.id) {
      case "running": {
        const r = facts.running;
        if (!r || r.rows.length === 0) return null;
        const rows = r.rows.slice(0, REPORT_RUNNING);
        const columns: DataTableColumn<RunningRow>[] = [
          { id: "market", header: "Market", width: "minmax(0,1fr)", cell: (row) => (row.isPerp ? <MarketName id={row.market} href={marketHref(row.market)} /> : row.market) },
          { id: "side", header: "Side", width: "minmax(56px,auto)", cell: (row) => <SideCell side={row.side} /> },
          { id: "ordered", header: "Ordered", width: "minmax(72px,auto)", numeric: true, cell: (row) => usd(row.orderedUsd) },
          {
            id: "executed",
            header: "Executed",
            width: "minmax(96px,auto)",
            numeric: true,
            cell: (row) => (row.executedUsd === null ? null : <>{usd(row.executedUsd)}<ExecutedTag kind={row.kind} /></>),
          },
          {
            id: "left",
            header: "Left",
            width: "minmax(96px,auto)",
            numeric: true,
            cell: (row) => (row.leftUsd === null ? null : <>{usd(row.leftUsd)}<ExecutedTag kind={row.kind} /></>),
          },
          { id: "ends", header: "Ends in", width: "minmax(64px,auto)", numeric: true, cell: (row) => formatDuration(row.endsInMs / 1000) },
          { id: "wallet", header: "Wallet", width: "max-content", cell: (row) => <Wallet address={row.user} /> },
        ];
        return {
          label: label("table"),
          caption: `The ${formatCount(rows.length)} running TWAP orders with the most left to execute`,
          note: `est. marks an executed or left amount that is an estimate: the size at the mid price, times the share of the time elapsed. Source ${runningSource()}.`,
          figure: <ReportTable caption="The running TWAP orders with the most left to execute" columns={columns} rows={rows} rowId={(row) => String(row.id)} />,
        };
      }
      case "twap": {
        const t = facts.twap;
        if (!t) return null;
        const statusColumns: DataTableColumn<StatusRow>[] = [
          { id: "status", header: "Status", width: "minmax(0,1fr)", cell: (row) => row.label },
          { id: "orders", header: "Orders", width: "minmax(64px,auto)", numeric: true, cell: (row) => formatCount(row.orders) },
          { id: "share", header: "Share", width: "minmax(56px,auto)", numeric: true, cell: (row) => formatShare(row.share, 1, { decimals: 0 }) },
          { id: "executed", header: "Executed", width: "minmax(80px,auto)", numeric: true, cell: (row) => usd(row.executedUsd) },
        ];
        const pressureColumns: DataTableColumn<TwapTopRow>[] = [
          { id: "market", header: "Market", width: "minmax(0,1fr)", cell: (row) => <MarketName id={row.id} href={marketHref(row.id)} /> },
          { id: "bought", header: "Bought", width: "minmax(72px,auto)", numeric: true, cell: (row) => usd(row.boughtUsd) },
          { id: "sold", header: "Sold", width: "minmax(72px,auto)", numeric: true, cell: (row) => usd(row.soldUsd) },
          { id: "net", header: "Net", width: "minmax(72px,auto)", numeric: true, cell: (row) => formatUsdFigure(row.netUsd, { signed: true }) },
          { id: "orders", header: "Orders", width: "minmax(56px,auto)", numeric: true, cell: (row) => formatCount(row.orders) },
        ];
        return {
          label: label("table"),
          caption: `TWAP orders started over ${t.figures.span.complete ? "24 hours" : t.figures.span.label}, by status, and the markets they pushed`,
          note: `Executed is the amount of the orders started in the window. The second table is what the finished and stopped orders bought and sold, for the ${formatCount(Math.min(REPORT_MARKETS, t.pressure.rows.length))} markets with the largest net. Source ${twapSource()}.`,
          figure: (
            <>
              <ReportTable caption="TWAP orders by status" columns={statusColumns} rows={t.status} rowId={(row) => row.id} />
              <ReportTable caption="What the finished and stopped TWAP orders bought and sold, by market" columns={pressureColumns} rows={t.pressure.rows.slice(0, REPORT_MARKETS)} rowId={(row) => row.id} />
            </>
          ),
        };
      }
      case "large": {
        const l = facts.large;
        const entry = data.fills.data ? fillClass(data.fills.data, facts.floor) : null;
        if (!l || !entry) return null;
        const rows = tradeRows(entry.newest).slice(0, REPORT_TRADES);
        const tradeColumns: DataTableColumn<TradeRow>[] = [
          { id: "time", header: "Time · UTC", width: "minmax(104px,auto)", cell: (row) => timeCell(row.timeMs) },
          { id: "market", header: "Market", width: "minmax(0,1fr)", cell: (row) => <MarketName id={row.market} href={marketHref(row.market)} /> },
          { id: "side", header: "Taker side", width: "minmax(72px,auto)", cell: (row) => <SideCell side={row.takerSide} /> },
          { id: "size", header: "Size", width: "minmax(72px,auto)", numeric: true, cell: (row) => usd(row.sizeUsd) },
          {
            id: "action",
            header: "Taker action",
            width: "minmax(104px,auto)",
            cell: (row) => (row.action === null && row.liquidation !== true ? null : <span className="inline-flex items-center gap-2">{row.action}{row.liquidation === true && <LiquidationTag />}</span>),
          },
        ];
        const marketColumns: DataTableColumn<(typeof l.markets)[number]>[] = [
          { id: "market", header: "Market", width: "minmax(0,1fr)", cell: (row) => <MarketName id={row.coin} href={marketHref(row.coin)} /> },
          { id: "trades", header: "Trades", width: "minmax(56px,auto)", numeric: true, cell: (row) => formatCount(row.trades) },
          { id: "traded", header: "Traded", width: "minmax(72px,auto)", numeric: true, cell: (row) => usd(row.volumeUsd) },
          { id: "buys", header: "Taker buys", width: "minmax(80px,auto)", numeric: true, cell: (row) => usd(row.takerBuyUsd) },
          { id: "sells", header: "Taker sells", width: "minmax(80px,auto)", numeric: true, cell: (row) => usd(row.takerSellUsd) },
        ];
        return {
          label: label("table"),
          caption: `The newest large trades of ${floorWords(facts.floor)} or more, and the markets they print on`,
          note: `Of the trades held, ${l.figures.held?.clause}. A trade whose taker is not known has an empty side. Source ${fillsSource()}.`,
          figure: (
            <>
              <ReportTable caption="The newest large trades held" columns={tradeColumns} rows={rows} rowId={(row) => String(row.id)} />
              <ReportTable caption="The markets with the most dollars of large trades held" columns={marketColumns} rows={l.markets.slice(0, REPORT_MARKETS)} rowId={(row) => row.coin} />
            </>
          ),
        };
      }
      case "closed": {
        const c = facts.closed;
        if (!c) return null;
        const columns: DataTableColumn<(typeof c.markets)[number]>[] = [
          { id: "market", header: "Market", width: "minmax(0,1fr)", cell: (row) => <MarketName id={row.coin} href={marketHref(row.coin)} /> },
          { id: "trades", header: "Closed trades", width: "minmax(80px,auto)", numeric: true, cell: (row) => formatCount(row.trades) },
          { id: "volume", header: "Volume", width: "minmax(80px,auto)", numeric: true, cell: (row) => usd(row.volumeUsd) },
          { id: "result", header: "Result", width: "minmax(80px,auto)", numeric: true, cell: (row) => resultCell(row.pnlUsd) },
        ];
        return {
          label: label("table"),
          caption: `The markets with the most closed trades over ${closedWords(DEFAULT_CLOSED_WINDOW)}`,
          note: `The result is before fees. Source ${closedSource()}.`,
          figure: <ReportTable caption="Closed trades by market" columns={columns} rows={c.markets.slice(0, REPORT_MARKETS)} rowId={(row) => row.coin} />,
        };
      }
      case "pnl": {
        const p = facts.pnl;
        if (!p) return null;
        const columns: DataTableColumn<(typeof p.days)[number]>[] = [
          { id: "day", header: "Day · UTC", width: "minmax(0,1fr)", cell: (row) => `${row.date}${row.partial ? ", in progress" : ""}` },
          { id: "markets", header: "Markets", width: "minmax(56px,auto)", numeric: true, cell: (row) => formatCount(row.markets) },
          { id: "result", header: "Result", width: "minmax(88px,auto)", numeric: true, cell: (row) => resultCell(row.pnlUsd) },
        ];
        return {
          label: label("table"),
          caption: "Realized result of every perpetual market, by UTC day",
          note: `Closed trades only, before fees. The day in progress is not final. Source ${pnlSource()}.`,
          figure: <ReportTable caption="Realized result by day" columns={columns} rows={p.days} rowId={(row) => row.date} />,
        };
      }
    }
  };

  // The chapters are drawn first, so the source numbers they cite are known before the list is printed.
  const drawn = model.chapters.map((chapter) => ({ chapter, figure: draw(chapter) })).filter((entry) => entry.figure !== null);
  const pressure = facts.twap?.pressure.rows.slice(0, 8) ?? [];
  const titleFigure =
    pressure.length > 0 ? (
      <ReportFigure label="Figure 1" caption={`What the TWAP orders bought and sold on the ${formatCount(pressure.length)} markets with the largest net`} note={`Finished and stopped orders only; a buy and a sell are a side, neither good nor bad. Source ${twapSource()}.`}>
        <RankBar
          caption="What the finished and stopped TWAP orders bought and sold, by market"
          head={["Market", "", "Bought plus sold", ""]}
          rows={pressure.map((row) => ({
            id: row.id,
            label: <MarketName id={row.id} />,
            segments: [
              { value: row.boughtUsd, tone: "native" },
              { value: row.soldUsd, tone: "muted" },
            ],
            value: usd(row.boughtUsd + row.soldUsd),
          }))}
        />
        {SIDES_LEGEND}
      </ReportFigure>
    ) : undefined;

  return (
    <PageSection className="space-y-0">
      <ReportSheet
        kicker="Perpetuals · Order flow"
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
          <p className="col-start-2 max-w-[72ch] text-[14px] leading-[22px] text-text-secondary max-[900px]:col-start-1">{model.method}</p>
        </section>
      </ReportSheet>
    </PageSection>
  );
}
