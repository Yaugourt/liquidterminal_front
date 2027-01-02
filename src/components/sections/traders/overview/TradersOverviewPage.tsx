"use client";

import { Faq } from "@/components/socle/Faq";
import { useReportReadTime } from "@/components/socle/page-chrome";
import { PERPETUALS_PHOTO } from "@/components/socle/photos/perpetuals";
import { PanelBoard } from "@/components/socle/PanelBoard";
import { PanelStack } from "@/components/socle/PanelRow";
import type { PanelView } from "@/components/socle/panel-view";
import { SectionHeader } from "@/components/socle/SectionHeader";
import { StatusLine } from "@/components/socle/StatusLine";
import { ReportOnly, ScreenOnly, ViewModeProvider } from "@/components/socle/ViewMode";
import type { ViewMode } from "@/components/socle/view-mode";
import { HL_SECTIONS, rebuiltGroup } from "@/lib/sidebar-config";
import { TRADERS_REASON, useTradersDays, useTradersOverview, type TradersOverview } from "@/services/traders";
import { useReadState } from "../../perpetuals/shared/read";
import { ReportWaiting } from "../../perpetuals/shared/report-parts";
import { useTopOnViewSwitch } from "../../perpetuals/shared/useTopOnViewSwitch";
import { lineFor, sectionRows } from "../shared/board";
import { DAYS_WHOLE } from "../shared/days";
import { countText, pctText, stampText, usdText } from "../shared/labels";
import { TRADERS_FAQ } from "./faq";
import { readRange } from "./model";
import { AccountSizePanel } from "./panels/AccountSizePanel";
import { ActivePanel } from "./panels/ActivePanel";
import { ConcentrationPanel } from "./panels/ConcentrationPanel";
import { FeesPerTraderPanel } from "./panels/FeesPerTraderPanel";
import { GlancePanel } from "./panels/GlancePanel";
import { LiquidatedPanel } from "./panels/LiquidatedPanel";
import { PositionsPanel } from "./panels/PositionsPanel";
import { Top5Panel, top5Summary } from "./panels/Top5Panel";
import { WinnersPanel } from "./panels/WinnersPanel";
import { TradersReport } from "./report/TradersReport";

const TRADERS = HL_SECTIONS.find((section) => section.id === "traders");

const WHOLE = { id: "overview", name: "The overview" } as const;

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
 * The Traders Overview. One read (`/traders/overview`, every 60 s while mounted, a 304 when nothing changed) feeds the
 * panels and the Report; the two daily charts read the closed days (`/traders/days`, every 10 minutes). A block the back could not read is one line, never an empty box; a failure of the whole read is
 * one line with a Retry. On a phone the ribbon comes first and every other panel is folded. The foot says the range of
 * the read times, since the panels are read at different moments.
 */
function TradersBody() {
  useTopOnViewSwitch();
  const hook = useTradersOverview();
  const read = useReadState(hook);
  const data = read.data;
  const range = data ? readRange(data) : null;
  const days = useReadState(useTradersDays());
  const summary = summaries(data);

  useReportReadTime(range?.to ?? null);
  const section = TRADERS ? rebuiltGroup(TRADERS) : undefined;
  if (!section) return null;

  const retry = read.refetch;
  const failed = data === null && read.hasError && !read.isLoading;
  const activeLine =
    data !== null && data.activeSeries.data === null && data.activeSeries.reasons.includes(TRADERS_REASON.seriesEmpty)
      ? { id: "series", node: <StatusLine title="Active traders, hour by hour">No hourly sample of the 24 hour count is stored yet. The API records one each hour; the chart appears with the first ones.</StatusLine> }
      : lineFor(read, WHOLE, "active", "The hourly count", data?.activeSeries);
  // The panel holds two reads, the last 24 hours and the closed days: it gives way to a line only when both are missing.
  const nowLine = lineFor(read, WHOLE, "liquidated", "The liquidated wallets", data?.liquidated);
  const liquidatedLine = nowLine && lineFor(days, DAYS_WHOLE, "liquidated", "The liquidated wallets by day", days.data?.liquidated) ? nowLine : null;
  const feesLine = lineFor(days, DAYS_WHOLE, "active", "The counts of the closed days", days.data?.active) ?? lineFor(days, DAYS_WHOLE, "fees", "The fees of the closed days", days.data?.fees);

  const rows = sectionRows([
    { variant: "full", panels: [{ key: "glance", kind: "figures", node: <GlancePanel read={read} />, line: lineFor(read, WHOLE, "glance", "The counts of traders", data?.glance) }] },
    { variant: "full", panels: [{ key: "active", kind: "chart", size: "wide", node: <ActivePanel read={read} />, line: activeLine, fold: { title: "How many addresses trade?", summary: summary.active } }] },
    {
      variant: "halves",
      panels: [
        { key: "winners", kind: "mixed", size: "medium", node: <WinnersPanel read={read} />, line: lineFor(read, WHOLE, "winners", "The winners and losers", data?.winners), fold: { title: "Do more traders win or lose?", summary: summary.winners } },
        { key: "size", kind: "mixed", size: "medium", node: <AccountSizePanel read={read} />, line: lineFor(read, WHOLE, "size", "The account sizes", data?.accountSize), fold: { title: "Many accounts, little money?", summary: summary.size } },
      ],
    },
    {
      variant: "thirds",
      panels: [
        { key: "concentration", kind: "table", size: "small", node: <ConcentrationPanel read={read} />, line: lineFor(read, WHOLE, "concentration", "The concentration", data?.concentration), fold: { title: "Concentration", summary: summary.concentration } },
        { key: "top5", kind: "table", size: "small", node: <Top5Panel read={read} />, line: lineFor(read, WHOLE, "top5", "The Top 5", data?.top5), fold: { title: "Top 5", summary: summary.top5 } },
        { key: "positions", kind: "table", size: "small", node: <PositionsPanel read={read} />, line: lineFor(read, WHOLE, "positions", "The largest positions", data?.positions), fold: { title: "Largest positions", summary: summary.positions } },
      ],
    },
    {
      variant: "halves",
      panels: [
        { key: "liquidated", kind: "mixed", size: "medium", node: <LiquidatedPanel read={read} days={days} />, line: liquidatedLine, fold: { title: "How many wallets are liquidated each day?", summary: summary.liquidated } },
        { key: "fees", kind: "mixed", size: "medium", node: <FeesPerTraderPanel read={days} />, line: feesLine, fold: { title: "What does a trader pay a day in fees?", summary: "The fees of a day over the addresses that traded" } },
      ],
    },
  ]);

  return (
    <>
      <SectionHeader section={section} title="Traders" photo={PERPETUALS_PHOTO} activeHref="/traders" />
      <ScreenOnly>
        <PanelStack>
          {failed ? (
            <StatusLine title="Traders could not be read" action={{ label: "Retry", onClick: retry }}>
              The overview did not come back. It is asked again by itself.
            </StatusLine>
          ) : (
            <PanelBoard rows={rows} />
          )}
          {range && <p className="px-1 text-[12px] leading-4 text-text-secondary">{`Data read ${stampText(range.from)} to ${stampText(range.to)}. Each panel gives its own read time.`}</p>}
          <Faq items={TRADERS_FAQ} />
        </PanelStack>
      </ScreenOnly>
      <ReportOnly>
        <PanelStack>{data && range ? <TradersReport data={data} days={days.data} range={range} /> : <ReportWaiting failed={read.hasError && !read.isLoading} onRetry={retry} loadingText="Reading the figures" />}</PanelStack>
      </ReportOnly>
    </>
  );
}

/** The page of `/traders`: the Overview tab of the Traders section, in a view mode the server read from the address. */
export function TradersOverviewPage({ initialView, initialShow }: { initialView: ViewMode; initialShow: PanelView }) {
  return (
    <ViewModeProvider initial={initialView} show={initialShow}>
      <TradersBody />
    </ViewModeProvider>
  );
}

