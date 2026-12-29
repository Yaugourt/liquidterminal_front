"use client";

import type { ReactNode } from "react";
import { Faq } from "@/components/socle/Faq";
import { useReportReadTime } from "@/components/socle/page-chrome";
import { PERPETUALS_PHOTO } from "@/components/socle/photos/perpetuals";
import { PanelRow, PanelStack } from "@/components/socle/PanelRow";
import { SectionHeader } from "@/components/socle/SectionHeader";
import { ReportOnly, ScreenOnly, ViewModeProvider } from "@/components/socle/ViewMode";
import type { ViewMode } from "@/components/socle/view-mode";
import { HL_SECTIONS, rebuiltGroup } from "@/lib/sidebar-config";
import { useTradersExposure, type Block, type TradersExposure } from "@/services/traders";
import { BlockLine } from "../../hip3/shared/BlockLine";
import { PhoneFold, useIsPhone } from "../../perpetuals/shared/checkup/PhoneFold";
import { StatusLine } from "../../perpetuals/shared/checkup/StatusLine";
import { useReadState } from "../../perpetuals/shared/read";
import { ReportWaiting } from "../../perpetuals/shared/report-parts";
import { useMinWidth } from "../../perpetuals/shared/useMinWidth";
import { useTopOnViewSwitch } from "../../perpetuals/shared/useTopOnViewSwitch";
import { countText, pctText, stampText, usdText } from "../shared/labels";
import { EXPOSURE_FAQ } from "./faq";
import { bookResult, hourText, NATIVE_NOTE, TOP_TRADERS_NOTE } from "./model";
import { DistancePanel } from "./panels/DistancePanel";
import { EntriesPanel } from "./panels/EntriesPanel";
import { ExposureGlancePanel } from "./panels/ExposureGlancePanel";
import { ExposureLiquidatedPanel } from "./panels/ExposureLiquidatedPanel";
import { ExposureMarketsPanel } from "./panels/ExposureMarketsPanel";
import { ExposurePositionsPanel } from "./panels/ExposurePositionsPanel";
import { FundingPanel } from "./panels/FundingPanel";
import { LeveragePanel } from "./panels/LeveragePanel";
import { ExposureReport } from "./report/ExposureReport";

const TRADERS = HL_SECTIONS.find((section) => section.id === "traders");
const PAIR_FROM = 1200;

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
 * The Traders Exposure: what a group of top traders holds on native perpetual markets. One read (`/traders/exposure`,
 * again every 60 s) feeds every panel and the Report; each panel says its own read time. A block that was not read is one
 * line, never an empty box. On a phone the glance comes first and every other panel is folded.
 */
function ExposureBody() {
  useTopOnViewSwitch();
  const phone = useIsPhone();
  const wide = useMinWidth(PAIR_FROM);
  const hook = useTradersExposure();
  const read = useReadState(hook);
  const data = read.data;
  const to = data ? readTo([data.glance, data.leverage, data.distance, data.positions, data.markets, data.funding, data.liquidated]) : null;
  const summary = summaries(data);

  useReportReadTime(to);
  const section = TRADERS ? rebuiltGroup(TRADERS) : undefined;
  if (!section) return null;

  const retry = read.refetch;
  const isLine = (block: Block<unknown> | undefined) => data !== null && block !== undefined && block.data === null;
  const failed = data === null && read.hasError && !read.isLoading;
  const node = (name: string, block: Block<unknown> | undefined, panel: ReactNode) => (isLine(block) ? <BlockLine name={name} block={block} onRetry={retry} /> : panel);
  const nodes = {
    glance: node("The exposure figures", data?.glance, <ExposureGlancePanel read={read} />),
    leverage: node("The leverage", data?.leverage, <LeveragePanel read={read} />),
    distance: node("The distances to liquidation", data?.distance, <DistancePanel read={read} />),
    entries: <EntriesPanel read={read} />,
    funding: node("The funding", data?.funding, <FundingPanel read={read} />),
    positions: node("The open positions", data?.positions, <ExposurePositionsPanel read={read} />),
    markets: node("The markets", data?.markets, <ExposureMarketsPanel read={read} />),
    liquidated: node("The liquidated wallets", data?.liquidated, <ExposureLiquidatedPanel read={read} />),
  };
  const lines = { leverage: isLine(data?.leverage), distance: isLine(data?.distance), entries: false, funding: isLine(data?.funding), positions: isLine(data?.positions), markets: isLine(data?.markets), liquidated: isLine(data?.liquidated) };
  // Drawn from the positions and the markets: without one of them their own line says it, the drawing adds nothing.
  const entries = !lines.positions && !lines.markets;
  const folded = (key: keyof typeof lines, title: string) =>
    lines[key] ? (
      <div key={key}>{nodes[key]}</div>
    ) : (
      <PhoneFold key={key} title={title} summary={summary[key]}>
        {nodes[key]}
      </PhoneFold>
    );
  const single = (key: keyof typeof lines) => (lines[key] ? <div key={key}>{nodes[key]}</div> : <PanelRow key={key}>{nodes[key]}</PanelRow>);
  const pair = (keys: ReadonlyArray<"leverage" | "distance">) => {
    const panels = keys.filter((key) => !lines[key]);
    const out = keys.filter((key) => lines[key]).map((key) => <div key={key}>{nodes[key]}</div>);
    if (panels.length === 1 || !wide) out.push(...panels.map((key) => <PanelRow key={key}>{nodes[key]}</PanelRow>));
    else
      out.push(
        <PanelRow key="pair" variant="halves" className="items-start">
          {panels.map((key) => (
            <div key={key} className="min-w-0">
              {nodes[key]}
            </div>
          ))}
        </PanelRow>
      );
    return out;
  };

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
              {isLine(data?.glance) ? nodes.glance : <PanelRow>{nodes.glance}</PanelRow>}
              {phone ? (
                <>
                  {entries && folded("entries", "In profit since entry")}
                  {folded("funding", "Paid or paying to hold")}
                  {folded("leverage", "Leverage and margin")}
                  {folded("distance", "Distance to liquidation")}
                  {folded("positions", "Open positions")}
                  {folded("markets", "Exposure by market")}
                  {folded("liquidated", "Liquidated wallets")}
                </>
              ) : (
                <>
                  {entries && single("entries")}
                  {single("funding")}
                  {pair(["leverage", "distance"])}
                  {single("positions")}
                  {single("markets")}
                  {single("liquidated")}
                </>
              )}
            </>
          )}
          {to && <p className="px-1 text-[12px] leading-4 text-text-secondary">{`Data read up to ${stampText(to)}. Each panel gives its own read time.`}</p>}
          <Faq items={EXPOSURE_FAQ} />
        </PanelStack>
      </ScreenOnly>
      <ReportOnly>
        <PanelStack>{data && to ? <ExposureReport data={data} readAt={to} /> : <ReportWaiting failed={read.hasError && !read.isLoading} onRetry={retry} loadingText="Reading the positions" />}</PanelStack>
      </ReportOnly>
    </>
  );
}

/** The page of `/traders/exposure`, in a view mode the server read from the address. */
export function TradersExposurePage({ initialView }: { initialView: ViewMode }) {
  return (
    <ViewModeProvider initial={initialView}>
      <ExposureBody />
    </ViewModeProvider>
  );
}
