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
import { TRADERS_REASON, useTradersOverview, type Block, type TradersOverview } from "@/services/traders";
import { BlockLine } from "../../hip3/shared/BlockLine";
import { useMinWidth } from "../../perpetuals/shared/useMinWidth";
import { PhoneFold, useIsPhone } from "../../perpetuals/shared/checkup/PhoneFold";
import { StatusLine } from "../../perpetuals/shared/checkup/StatusLine";
import { useReadState } from "../../perpetuals/shared/read";
import { ReportWaiting } from "../../perpetuals/shared/report-parts";
import { useTopOnViewSwitch } from "../../perpetuals/shared/useTopOnViewSwitch";
import { countText, pctText, stampText, usdText } from "../shared/labels";
import { TRADERS_FAQ } from "./faq";
import { readRange } from "./model";
import { AccountSizePanel } from "./panels/AccountSizePanel";
import { ActivePanel } from "./panels/ActivePanel";
import { ConcentrationPanel } from "./panels/ConcentrationPanel";
import { GlancePanel } from "./panels/GlancePanel";
import { LiquidatedPanel } from "./panels/LiquidatedPanel";
import { PositionsPanel } from "./panels/PositionsPanel";
import { Top5Panel, top5Summary } from "./panels/Top5Panel";
import { WinnersPanel } from "./panels/WinnersPanel";
import { TradersReport } from "./report/TradersReport";

const TRADERS = HL_SECTIONS.find((section) => section.id === "traders");

/** Two or three panels sit side by side from this width; under it each has the whole row. */
const PAIR_FROM = 1200;

/** The one line a phone shows on a folded panel. */
function summaries(data: TradersOverview | null) {
  const week = data?.winners.data?.windows.find((row) => row.window === "week") ?? null;
  const size = data?.accountSize.data ?? null;
  const top10 = data?.concentration.data?.rows.find((row) => row.top === 10) ?? null;
  const liq = data?.liquidated.data ?? null;
  const positions = data?.positions.data ?? null;
  return {
    active: "The 24 hour count, hour by hour",
    winners: week && week.traded > 0 ? `${pctText(week.inGain / week.traded)} in gain of ${countText(week.traded)} listed that traded, 7d` : "Listed accounts in gain and in loss",
    size: size ? `${usdText(size.valueListed)} over ${countText(size.listed)} listed accounts` : "Listed accounts by value now",
    concentration: top10?.volumeShare != null ? `Top 10 hold ${pctText(top10.volumeShare)} of listed volume, 7d` : "Volume and gains of the largest",
    liquidated: liq ? `${countText(liq.wallets)} wallets, ${usdText(liq.notional)} in ${liq.hours}h` : "Wallets liquidated in 24 hours",
    top5: top5Summary(data?.top5.data ?? null),
    positions: positions?.rows[0] ? `Largest ${positions.rows[0].coin} ${positions.rows[0].side}, ${usdText(positions.rows[0].value)}` : "Among the read addresses",
  };
}

/**
 * The Traders Overview. One read (`/traders/overview`, every 60 s while mounted, a 304 when nothing changed) feeds every
 * panel and the Report. A block the back could not read is one line, never an empty box; a failure of the whole read is
 * one line with a Retry. On a phone the ribbon comes first and every other panel is folded. The foot says the range of
 * the read times, since the panels are read at different moments.
 */
function TradersBody() {
  useTopOnViewSwitch();
  const phone = useIsPhone();
  const wide = useMinWidth(PAIR_FROM);
  const hook = useTradersOverview();
  const read = useReadState(hook);
  const data = read.data;
  const range = data ? readRange(data) : null;
  const summary = summaries(data);

  useReportReadTime(range?.to ?? null);
  const section = TRADERS ? rebuiltGroup(TRADERS) : undefined;
  if (!section) return null;

  const retry = read.refetch;
  const isLine = (block: Block<unknown> | undefined) => data !== null && block !== undefined && block.data === null;
  const failed = data === null && read.hasError && !read.isLoading;
  const seriesEmpty = data !== null && data.activeSeries.data === null && data.activeSeries.reasons.includes(TRADERS_REASON.seriesEmpty);

  /** A panel, or the one line that stands in for it when its block was not read. */
  const node = (name: string, block: Block<unknown> | undefined, panel: ReactNode) => (isLine(block) ? <BlockLine name={name} block={block} onRetry={retry} /> : panel);
  const nodes = {
    glance: node("The counts of traders", data?.glance, <GlancePanel read={read} />),
    active: seriesEmpty ? (
      <StatusLine title="Active traders, hour by hour">No hourly sample of the 24 hour count is stored yet. The API records one each hour; the chart appears with the first ones.</StatusLine>
    ) : (
      node("The hourly count", data?.activeSeries, <ActivePanel read={read} />)
    ),
    winners: node("The winners and losers", data?.winners, <WinnersPanel read={read} />),
    size: node("The account sizes", data?.accountSize, <AccountSizePanel read={read} />),
    concentration: node("The concentration", data?.concentration, <ConcentrationPanel read={read} />),
    liquidated: node("The liquidated wallets", data?.liquidated, <LiquidatedPanel read={read} />),
    top5: node("The Top 5", data?.top5, <Top5Panel read={read} />),
    positions: node("The largest positions", data?.positions, <PositionsPanel read={read} />),
  };
  const lines = {
    active: isLine(data?.activeSeries),
    winners: isLine(data?.winners),
    size: isLine(data?.accountSize),
    concentration: isLine(data?.concentration),
    liquidated: isLine(data?.liquidated),
    top5: isLine(data?.top5),
    positions: isLine(data?.positions),
  };

  /** A row of panels; the lines among them go above it, each on the whole width. */
  const row = (variant: "halves" | "thirds", keys: ReadonlyArray<keyof typeof lines>) => {
    const panels = keys.filter((key) => !lines[key]);
    const out = keys.filter((key) => lines[key]).map((key) => <div key={key}>{nodes[key]}</div>);
    if (panels.length === 1 || !wide) out.push(...panels.map((key) => <PanelRow key={key}>{nodes[key]}</PanelRow>));
    else if (panels.length > 1)
      out.push(
        <PanelRow key={panels.join("-")} variant={panels.length === 3 ? variant : "halves"} className="items-start">
          {panels.map((key) => (
            <div key={key} className="min-w-0">
              {nodes[key]}
            </div>
          ))}
        </PanelRow>
      );
    return out;
  };
  const folded = (key: keyof typeof lines, title: string) =>
    lines[key] ? (
      <div key={key}>{nodes[key]}</div>
    ) : (
      <PhoneFold key={key} title={title} summary={summary[key]}>
        {nodes[key]}
      </PhoneFold>
    );

  return (
    <>
      <SectionHeader section={section} title="Traders" photo={PERPETUALS_PHOTO} activeHref="/traders" />
      <ScreenOnly>
        <PanelStack>
          {failed ? (
            <StatusLine title="Traders could not be read" action={{ label: "Retry", onClick: retry }}>
              The overview did not come back. It is asked again by itself.
            </StatusLine>
          ) : phone ? (
            <>
              {isLine(data?.glance) ? nodes.glance : <PanelRow>{nodes.glance}</PanelRow>}
              {folded("active", "Active traders")}
              {folded("winners", "Winners and losers")}
              {folded("size", "Account size")}
              {folded("concentration", "Concentration")}
              {folded("liquidated", "Liquidated wallets")}
              {folded("top5", "Top 5")}
              {folded("positions", "Largest positions")}
            </>
          ) : (
            <>
              {isLine(data?.glance) ? nodes.glance : <PanelRow>{nodes.glance}</PanelRow>}
              {row("halves", ["active", "winners"])}
              {row("thirds", ["size", "concentration", "liquidated"])}
              {row("halves", ["top5", "positions"])}
            </>
          )}
          {range && <p className="px-1 text-[12px] leading-4 text-text-secondary">{`Data read ${stampText(range.from)} to ${stampText(range.to)}. Each panel gives its own read time.`}</p>}
          <Faq items={TRADERS_FAQ} />
        </PanelStack>
      </ScreenOnly>
      <ReportOnly>
        <PanelStack>{data && range ? <TradersReport data={data} range={range} /> : <ReportWaiting failed={read.hasError && !read.isLoading} onRetry={retry} loadingText="Reading the figures" />}</PanelStack>
      </ReportOnly>
    </>
  );
}

/** The page of `/traders`: the Overview tab of the Traders section, in a view mode the server read from the address. */
export function TradersOverviewPage({ initialView }: { initialView: ViewMode }) {
  return (
    <ViewModeProvider initial={initialView}>
      <TradersBody />
    </ViewModeProvider>
  );
}

