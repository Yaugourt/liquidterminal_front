"use client";

import type { ReactNode } from "react";
import { Faq } from "@/components/socle/Faq";
import { useReportReadTime } from "@/components/socle/page-chrome";
import { PERPETUALS_PHOTO } from "@/components/socle/photos/perpetuals";
import { PanelBoard, type BoardPanel, type BoardRow } from "@/components/socle/PanelBoard";
import type { PanelView } from "@/components/socle/panel-view";
import { PanelStack, type PanelRowVariant } from "@/components/socle/PanelRow";
import { usePanelShows, usePanelView } from "@/components/socle/PanelView";
import { PhoneFold, useIsPhone } from "@/components/socle/PhoneFold";
import { SectionHeader } from "@/components/socle/SectionHeader";
import { StatusLine } from "@/components/socle/StatusLine";
import { ReportOnly, ScreenOnly, ViewModeProvider } from "@/components/socle/ViewMode";
import type { ViewMode } from "@/components/socle/view-mode";
import { formatUtcDay } from "@/lib/formatters/dateFormatting";
import { HL_SECTIONS, rebuiltGroup } from "@/lib/sidebar-config";
import { usePriorityFeesOverview, type Block, type PriorityFeesOverview } from "@/services/priority-fees";
import { useGossipDaily } from "@/services/priority-fees/gossip-daily";
import { usePayersDaily } from "@/services/priority-fees/payers-daily";
import { BlockLine } from "../../hip3/shared/BlockLine";
import { useReadState } from "../../perpetuals/shared/read";
import { ReportWaiting } from "../../perpetuals/shared/report-parts";
import { useTopOnViewSwitch } from "../../perpetuals/shared/useTopOnViewSwitch";
import { WEEKDAYS } from "../../traders/activity/model";
import { fillCosts, payerDots, runningBurn, weekdayBurn } from "./charts-model";
import { priorityFeesFaq } from "./faq";
import { gossipDailyLine } from "./gossip-daily";
import { burnAndMoves, countText, gossipPrices, hypeText, newestReadAt, PAYERS_OFF_LINE, payersOff, priorityUse, shareText } from "./model";
import { payersDailyLine } from "./payers-daily";
import { BurnPanel } from "./panels/BurnPanel";
import { CostPanel, costText } from "./panels/CostPanel";
import { FillsPanel } from "./panels/FillsPanel";
import { GlancePanel } from "./panels/GlancePanel";
import { GossipAuctionsPanel } from "./panels/GossipAuctionsPanel";
import { GossipByDayPanel } from "./panels/GossipByDay";
import { GossipCostsPanel } from "./panels/GossipCostsPanel";
import { GossipWinnersPanel } from "./panels/GossipWinnersPanel";
import { MovesPanel } from "./panels/MovesPanel";
import { PayersByDayPanel } from "./panels/PayersByDay";
import { PayersPanel, payersTitle } from "./panels/PayersPanel";
import { TotalPanel } from "./panels/TotalPanel";
import { UsePanel } from "./panels/UsePanel";
import { WeekdayPanel } from "./panels/WeekdayPanel";
import { PriorityFeesReport } from "./report/PriorityFeesReport";

const SECTION = HL_SECTIONS.find((section) => section.id === "priority-fees");

/** The one line a phone shows on a folded panel. */
function summaries(data: PriorityFeesOverview | null) {
  const w = data?.window24h.data ?? null;
  const fills = data?.fills.data?.rows.length ?? 0;
  const live = data?.gossipLive.data ?? null;
  const gossip = data?.gossipCycles.data ?? null;
  const costs = gossipPrices(gossip?.costs)?.slots ?? [];
  const payers = data?.payers24h.data?.rows.length ?? 0;
  const days = data?.daily.data?.days ?? null;
  const moves = days ? burnAndMoves(days) : null;
  const use = days ? priorityUse(days) : null;
  const week = days ? weekdayBurn(days) : null;
  const cost = days ? fillCosts(days) : null;
  const total = days ? runningBurn(days) : null;
  const each = data?.payers24h.data ? payerDots(data.payers24h.data.rows) : null;
  return {
    weekday: week ? `Median ${WEEKDAYS[week.highest.weekday]} ${hypeText(week.highest.median)} HYPE, ${WEEKDAYS[week.lowest.weekday]} ${hypeText(week.lowest.median)}` : "The burn by day of the week",
    cost: cost ? `${cost.usd ? costText(cost.usd.latest, "usd") : costText(cost.hype.latest, "hype")} a paying fill on a median day` : "What a paying fill costs",
    each: each ? `${hypeText(each.top.each)} HYPE a fill for the ten largest` : "How often against how much",
    total: total ? `${hypeText(total.total)} HYPE since ${formatUtcDay(total.days[0].day)}` : "Everything added up",
    use: use ? `${shareText(use.latest.share)} of the fills on a median day, ${countText(use.latest.payers)} addresses` : "How much of the trading pays",
    moves: moves ? `${hypeText(moves.wild.hype)} HYPE on a wild day, ${hypeText(moves.calm.hype)} on a calm one` : "The burn against the range of BTC",
    burn: w ? `${hypeText(w.hype)} HYPE in 24 hours` : "Order priority burned over time",
    payers: payers > 0 && w ? `${countText(w.payers)} addresses paid in 24 hours` : "Who paid most",
    fills: fills > 0 ? `The last ${fills} fills that paid` : "The last fills that paid",
    auctions: live ? `${live.slots.length} slots running` : "The auctions running",
    costs: costs.length > 0 ? `Median ${costs.map((slot) => `${hypeText(slot.median)} HYPE on slot ${slot.slot}`).join(", ")}` : "What each auction cost",
    winners: gossip ? `${countText(gossip.auctions)} auctions over, ${shareText(gossip.auctions > 0 ? gossip.priced / gossip.auctions : null)} with a price` : "Who won the auctions",
  };
}

/** Heights of the charts, px. Two panels of a row are given the same one; they then grow together (see `EvenFill`). */
const HEIGHTS = {
  desk: { burn: 200, moves: 320, use: 404, cost: 404, payers: 320, byDay: 434, fills: 132, gossip: 280 },
  phone: { burn: 200, moves: 300, use: 384, cost: 280, payers: 300, byDay: 394, fills: 132, gossip: 280 },
};

/**
 * The Priority fees Overview. One read (`/priority-fees/overview`, every 20 s while mounted, a 304 when nothing changed)
 * feeds every panel and the Report but two, the payers and the gossip burn day by day, which have their own read (once
 * every 10 min, only while their panels are drawn or in the Report); the switches read nothing. Order priority first (glance, burn, use, payers, fills), the gossip priority apart (auctions
 * running, prices, winners). A block the back could not read, or does not read because it is switched off, is one line under
 * the panels, in every view, never an empty box. On a phone the glance is open and every other panel is folded under its summary.
 */
function PriorityFeesBody() {
  useTopOnViewSwitch();
  const view = usePanelView();
  const heights = HEIGHTS[useIsPhone() ? "phone" : "desk"];
  const hook = usePriorityFeesOverview();
  const read = useReadState(hook);
  const charts = usePanelShows("chart");
  const payersDaily = useReadState(usePayersDaily(charts));
  const gossipDaily = useReadState(useGossipDaily(charts));
  const data = read.data;
  const summary = summaries(data);
  const payersLine = payersDailyLine(payersDaily.data) !== null;
  const gossipLine = gossipDailyLine(gossipDaily.data) !== null;
  const gossipMedian = gossipDaily.data?.block.data?.summary.median ?? null;
  const topTen = payersDaily.data?.block.data?.summary.topTen ?? null;

  useReportReadTime(data ? newestReadAt(data) : null);
  const section = SECTION ? rebuiltGroup(SECTION) : undefined;
  if (!section) return null;

  const retry = read.refetch;
  const isOut = (block: Block<unknown> | undefined) => data !== null && block !== undefined && block.data === null;
  const failed = data === null && read.hasError && !read.isLoading;
  const out = {
    glance: isOut(data?.window24h) && isOut(data?.window7d),
    burn: isOut(data?.hourly) && isOut(data?.daily),
    daily: isOut(data?.daily),
    payers: isOut(data?.payers24h) && isOut(data?.payers7d),
    fills: isOut(data?.fills),
    auctions: isOut(data?.gossipLive),
    winners: isOut(data?.gossipCycles),
  };
  const noRanking = payersOff(data);
  // A back older than the prices gives none: no panel, and no line, since nothing failed.
  const noPrices = out.winners || (data?.gossipCycles.data != null && data.gossipCycles.data.costs === undefined);
  const lines = [
    { out: out.glance, name: "The glance figures", block: data?.window24h },
    // Five charts are drawn from this block: one line speaks for them all.
    { out: out.daily, name: out.burn ? "The burn over time and the daily figures" : "The daily figures", block: data?.daily },
    { out: out.payers && !noRanking, name: "The payers", block: data?.payers24h },
    { out: out.fills, name: "The latest fills", block: data?.fills },
    { out: out.auctions, name: "The gossip auctions", block: data?.gossipLive },
    { out: out.winners, name: "The gossip prices and winners", block: data?.gossipCycles },
  ].filter((line) => line.out);

  const fold = (title: string, text: string, node: ReactNode) => (
    <PhoneFold title={title} summary={text}>
      {node}
    </PhoneFold>
  );
  const row = (variant: PanelRowVariant, ...panels: readonly (BoardPanel | false)[]): BoardRow => ({ variant, panels: panels.filter((panel) => panel !== false) });
  const rows: BoardRow[] = [
    row("full", !out.glance && { key: "glance", kind: "figures", node: <GlancePanel read={read} /> }),
    row("full", !out.burn && { key: "burn", kind: "mixed", node: fold("Burn over time", summary.burn, <BurnPanel read={read} height={heights.burn} />) }),
    row(
      "halves",
      !out.daily && { key: "moves", kind: "chart", node: fold("Burn when BTC moves", summary.moves, <MovesPanel read={read} height={heights.moves} />) },
      !out.daily && { key: "weekday", kind: "chart", node: fold("Which days is speed bought?", summary.weekday, <WeekdayPanel read={read} height={heights.moves} />) }
    ),
    row(
      "halves",
      !out.daily && { key: "use", kind: "chart", node: fold("Fills and addresses that pay", summary.use, <UsePanel read={read} height={heights.use} />) },
      !out.daily && { key: "cost", kind: "chart", node: fold("Is going first getting dearer?", summary.cost, <CostPanel read={read} height={heights.cost} />) }
    ),
    // Its chart shares a row in Charts, its table does not.
    row("full", !out.payers && { key: "payers", kind: "mixed", size: view === "tables" ? "wide" : "medium", node: fold(payersTitle(view), view === "charts" ? summary.each : summary.payers, <PayersPanel read={read} height={heights.payers} />) }),
    row("full", !out.daily && { key: "total", kind: "chart", node: fold("How much has it burned in all?", summary.total, <TotalPanel read={read} height={heights.payers} />) }),
    row("full", {
      key: "payers-daily",
      kind: "chart",
      size: "wide",
      node: payersLine ? <PayersByDayPanel read={payersDaily} height={heights.byDay} /> : fold("Who pays, day by day", topTen === null ? "The largest payers over time" : `Ten addresses pay ${shareText(topTen)} on a median day`, <PayersByDayPanel read={payersDaily} height={heights.byDay} />),
    }),
    // Its chart shares a row, its table does not.
    row("full", !out.fills && { key: "fills", kind: "mixed", size: view === "tables" ? "wide" : "medium", node: fold("Fills paying priority", summary.fills, <FillsPanel read={read} height={heights.fills} />) }),
    row("full", !out.auctions && { key: "auctions", kind: "figures", node: fold("Gossip auctions", summary.auctions, <GossipAuctionsPanel read={read} />) }),
    row("full", !noPrices && { key: "gossip-prices", kind: "chart", node: fold("Gossip auction prices", summary.costs, <GossipCostsPanel read={read} height={heights.gossip} />) }),
    row("full", {
      key: "gossip-daily",
      kind: "chart",
      size: "wide",
      node: gossipLine ? <GossipByDayPanel read={gossipDaily} height={heights.gossip} /> : fold("How much do the gossip auctions burn a day?", gossipMedian === null ? "Added up by day and slot" : `${hypeText(gossipMedian)} HYPE on a median day`, <GossipByDayPanel read={gossipDaily} height={heights.gossip} />),
    }),
    row("full", !out.winners && { key: "winners", kind: "table", node: fold("Gossip winners", summary.winners, <GossipWinnersPanel read={read} />) }),
  ];
  return (
    <>
      <SectionHeader section={section} title="Priority fees" photo={PERPETUALS_PHOTO} activeHref="/priority-fees" />
      <ScreenOnly>
        <PanelStack>
          {failed ? (
            <StatusLine title="Priority fees could not be read" action={{ label: "Retry", onClick: retry }}>
              The overview did not come back. It is asked again by itself.
            </StatusLine>
          ) : (
            <PanelBoard rows={rows} />
          )}
          {noRanking && <StatusLine title={PAYERS_OFF_LINE.title}>{PAYERS_OFF_LINE.text}</StatusLine>}
          {lines.map((line) => <BlockLine key={line.name} name={line.name} block={line.block} onRetry={retry} />)}
          <Faq items={priorityFeesFaq(noRanking)} />
        </PanelStack>
      </ScreenOnly>
      <ReportOnly>
        <PanelStack>{data ? <PriorityFeesReport data={data} payersDaily={payersDaily.data} gossipDaily={gossipDaily.data} onRetry={retry} /> : <ReportWaiting failed={read.hasError && !read.isLoading} onRetry={retry} loadingText="Reading the figures" />}</PanelStack>
      </ReportOnly>
    </>
  );
}

/** The page of `/priority-fees`: the Overview of the Priority fees section, in the view mode and the panel view the server read from the address. */
export function PriorityFeesOverviewPage({ initialView, initialShow }: { initialView: ViewMode; initialShow: PanelView }) {
  return (
    <ViewModeProvider initial={initialView} show={initialShow}>
      <PriorityFeesBody />
    </ViewModeProvider>
  );
}
