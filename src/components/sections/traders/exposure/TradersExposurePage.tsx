"use client";

import { useEffect, useState } from "react";
import { Faq } from "@/components/socle/Faq";
import { useReportReadTime } from "@/components/socle/page-chrome";
import { PERPETUALS_PHOTO } from "@/components/socle/photos/perpetuals";
import { PanelBoard } from "@/components/socle/PanelBoard";
import { PanelStack } from "@/components/socle/PanelRow";
import { usePanelView } from "@/components/socle/PanelView";
import type { PanelView } from "@/components/socle/panel-view";
import { SectionHeader } from "@/components/socle/SectionHeader";
import { StatusLine } from "@/components/socle/StatusLine";
import { ReportOnly, ScreenOnly, useViewMode, ViewModeProvider } from "@/components/socle/ViewMode";
import type { ViewMode } from "@/components/socle/view-mode";
import { HL_SECTIONS, rebuiltGroup } from "@/lib/sidebar-config";
import { useCohortHistory, useTradersExposure, type Block, type TradersExposure } from "@/services/traders";
import { useReadState } from "../../perpetuals/shared/read";
import { ReportWaiting } from "../../perpetuals/shared/report-parts";
import { useTopOnViewSwitch } from "../../perpetuals/shared/useTopOnViewSwitch";
import { lineFor, sectionRows } from "../shared/board";
import { countText, pctText, stampText, usdText } from "../shared/labels";
import { EXPOSURE_FAQ } from "./faq";
import { bookResult, hourText, NATIVE_NOTE, TOP_TRADERS_NOTE, walletBooks } from "./model";
import { DistancePanel } from "./panels/DistancePanel";
import { EntriesPanel } from "./panels/EntriesPanel";
import { ExposureGlancePanel } from "./panels/ExposureGlancePanel";
import { ExposureLiquidatedPanel } from "./panels/ExposureLiquidatedPanel";
import { ExposureMarketsPanel } from "./panels/ExposureMarketsPanel";
import { ExposurePositionsPanel } from "./panels/ExposurePositionsPanel";
import { HistoryPanel } from "./panels/HistoryPanel";
import { FundingPanel } from "./panels/FundingPanel";
import { LeveragePanel } from "./panels/LeveragePanel";
import { MarketResultsPanel } from "./panels/MarketResultsPanel";
import { WalletsPanel } from "./panels/WalletsPanel";
import { ExposureReport } from "./report/ExposureReport";

const TRADERS = HL_SECTIONS.find((section) => section.id === "traders");
const WHOLE = { id: "exposure", name: "Exposure" } as const;

const readTo = (blocks: ReadonlyArray<Block<unknown>>) => blocks.reduce<number | null>((max, block) => (block.readAt !== null && (max === null || block.readAt > max) ? block.readAt : max), null);

/** The one line a phone shows on a folded panel. */
function summaries(data: TradersExposure | null) {
  const lev = data?.leverage.data ?? null;
  const dist = data?.distance.data ?? null;
  const positions = data?.positions.data ?? null;
  const markets = data?.markets.data ?? null;
  const funding = data?.funding.data ?? null;
  const liq = data?.liquidated.data ?? null;
  const book = positions ? bookResult(positions.rows) : null;
  return {
    entries: book && book.winningShare !== null ? `${pctText(book.winningShare)} of the value in profit` : "The price move since each entry",
    funding: funding ? `${hourText(funding.net, true)} an hour at the current rate` : "At the current funding rate",
    leverage: lev?.median != null ? `Median ${lev.median}x by position` : "Five buckets, cross and isolated",
    distance: dist ? `${countText(dist.counted)} positions within 100% of the mark` : "Up to 100% of the mark",
    positions: positions ? `${countText(positions.rows.length)} positions, ${countText(positions.wallets.length)} wallets` : "Every open position, largest first",
    markets: markets ? `${countText(markets.markets)} markets${markets.topTenShare !== null ? `, ten largest ${pctText(markets.topTenShare)}` : ""}` : "Value held in each market",
    liquidated: liq ? `${countText(liq.wallets)} wallets, ${usdText(liq.notional)} in ${liq.hours}h` : "Wallets liquidated in 24 hours",
  };
}

/**
 * Says whether what it stands beside is on screen. In a view that leaves it out, or in a phone fold that is closed, it is
 * not mounted or its effects are stopped (see `KeptMounted`): the page then knows the read behind it has no reader.
 */
function OnScreen({ onChange }: { onChange: (shown: boolean) => void }) {
  useEffect(() => {
    onChange(true);
    return () => onChange(false);
  }, [onChange]);
  return null;
}

/**
 * The Traders Exposure: what a group of top traders holds on native perpetual markets. One read (`/traders/exposure`,
 * again every 60 s) feeds every panel but the history of the group (the Positioning route, read only while its panel is
 * on screen or for the Report) and the Report; each panel says its own read time. A block that was not read is one line, never an empty box. On a phone the glance comes first
 * and every other panel is folded.
 */
function ExposureBody() {
  useTopOnViewSwitch();
  // The markets have nine columns: the whole width in Tables, half of it as a drawing.
  const inTables = usePanelView() === "tables";
  const hook = useTradersExposure();
  const read = useReadState(hook);
  const data = read.data;
  const to = data ? readTo([data.glance, data.leverage, data.distance, data.positions, data.markets, data.funding, data.liquidated]) : null;
  const report = useViewMode() === "report";
  const [historyShown, setHistoryShown] = useState(false);
  const history = useReadState(useCohortHistory(report || historyShown));
  const summary = summaries(data);

  useReportReadTime(to);
  const section = TRADERS ? rebuiltGroup(TRADERS) : undefined;
  if (!section) return null;

  const retry = read.refetch;
  const failed = data === null && read.hasError && !read.isLoading;
  const positionsLine = lineFor(read, WHOLE, "positions", "The open positions", data?.positions);
  const marketsLine = lineFor(read, WHOLE, "markets", "The markets", data?.markets);
  const books = data?.positions.data ? walletBooks(data.positions.data).length : null;
  const historyLine = lineFor(history, { id: "history", name: "The history of the group" }, "hours", "The history of the group", history.data?.history);
  // Beside the panel, or beside the line that stands in for it: both are read by someone.
  const historyReader = <OnScreen onChange={setHistoryShown} />;

  const rows = sectionRows([
    { variant: "full", panels: [{ key: "glance", kind: "figures", node: <ExposureGlancePanel read={read} />, line: lineFor(read, WHOLE, "glance", "The exposure figures", data?.glance) }] },
    { variant: "full", panels: [{ key: "history", kind: "chart", size: "wide", node: <>{historyReader}<HistoryPanel read={history} /></>, line: historyLine && { id: historyLine.id, node: <>{historyReader}{historyLine.node}</> }, fold: { title: "Have they been adding or cutting?", summary: "Long and short, hour by hour" } }] },
    { variant: "full", panels: [{ key: "entries", kind: "chart", size: "wide", node: <EntriesPanel read={read} />, line: positionsLine ?? marketsLine, fold: { title: "Are they in profit on what they hold?", summary: summary.entries } }] },
    {
      variant: "halves",
      panels: [
        { key: "markets", kind: "mixed", size: inTables ? "wide" : "medium", node: <ExposureMarketsPanel read={read} />, line: marketsLine, fold: { title: "What are they long and short?", summary: summary.markets } },
        { key: "results", kind: "chart", node: <MarketResultsPanel read={read} />, line: positionsLine, fold: { title: "Which markets make or lose them money?", summary: "Unrealized result by market" } },
      ],
    },
    {
      variant: "halves",
      panels: [
        { key: "leverage", kind: "mixed", size: "medium", node: <LeveragePanel read={read} />, line: lineFor(read, WHOLE, "leverage", "The leverage", data?.leverage), fold: { title: "How much leverage do they use?", summary: summary.leverage } },
        { key: "distance", kind: "mixed", size: "medium", node: <DistancePanel read={read} />, line: lineFor(read, WHOLE, "distance", "The distances to liquidation", data?.distance), fold: { title: "How far is their liquidation?", summary: summary.distance } },
      ],
    },
    {
      variant: "halves",
      panels: [
        { key: "funding", kind: "mixed", size: "medium", node: <FundingPanel read={read} />, line: lineFor(read, WHOLE, "funding", "The funding", data?.funding), fold: { title: "Paid or paying to hold", summary: summary.funding } },
        { key: "wallets", kind: "mixed", size: "medium", node: <WalletsPanel read={read} />, line: positionsLine, fold: { title: "Is this a crowd, or five wallets?", summary: books !== null ? `${countText(books)} wallets with a position` : "Value held by each wallet" } },
      ],
    },
    { variant: "full", panels: [{ key: "positions", kind: "table", node: <ExposurePositionsPanel read={read} />, line: positionsLine, fold: { title: "Open positions", summary: summary.positions } }] },
    { variant: "full", panels: [{ key: "liquidated", kind: "mixed", size: "wide", node: <ExposureLiquidatedPanel read={read} />, line: lineFor(read, WHOLE, "liquidated", "The liquidated wallets", data?.liquidated), fold: { title: "Liquidated wallets", summary: summary.liquidated } }] },
  ]);

  return (
    <>
      <SectionHeader section={section} title="Traders" photo={PERPETUALS_PHOTO} activeHref="/traders/exposure" />
      <ScreenOnly>
        <PanelStack>
          {failed ? (
            <StatusLine title="Exposure could not be read" action={{ label: "Retry", onClick: retry }}>
              The positions did not come back. They are asked again by themselves.
            </StatusLine>
          ) : (
            <>
              <p className="px-1 text-[12px] leading-4 text-text-secondary">{`${TOP_TRADERS_NOTE}: the open positions of up to 80 wallets picked from the 24 hour lists. ${NATIVE_NOTE}.`}</p>
              <PanelBoard rows={rows} />
            </>
          )}
          {to && <p className="px-1 text-[12px] leading-4 text-text-secondary">{`Data read up to ${stampText(to)}. Each panel gives its own read time.`}</p>}
          <Faq items={EXPOSURE_FAQ} />
        </PanelStack>
      </ScreenOnly>
      <ReportOnly>
        {/* The Report waits for the hours too: it may be the first to ask for them, and they are not unread while on their way. */}
        <PanelStack>{data && to && !(history.data === null && history.isLoading) ? <ExposureReport data={data} history={history.data?.history.data ?? null} readAt={to} /> : <ReportWaiting failed={read.hasError && !read.isLoading} onRetry={retry} loadingText="Reading the positions" />}</PanelStack>
      </ReportOnly>
    </>
  );
}

/** The page of `/traders/exposure`, in a view mode the server read from the address. */
export function TradersExposurePage({ initialView, initialShow }: { initialView: ViewMode; initialShow: PanelView }) {
  return (
    <ViewModeProvider initial={initialView} show={initialShow}>
      <ExposureBody />
    </ViewModeProvider>
  );
}
