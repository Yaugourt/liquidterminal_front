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
import { usePriorityFeesOverview, type Block, type PriorityFeesOverview } from "@/services/priority-fees";
import { usePayersDaily } from "@/services/priority-fees/payers-daily";
import { BlockLine } from "../../hip3/shared/BlockLine";
import { PhoneFold, useIsPhone } from "../../perpetuals/shared/checkup/PhoneFold";
import { StatusLine } from "../../perpetuals/shared/checkup/StatusLine";
import { useReadState } from "../../perpetuals/shared/read";
import { ReportWaiting } from "../../perpetuals/shared/report-parts";
import { useTopOnViewSwitch } from "../../perpetuals/shared/useTopOnViewSwitch";
import { PRIORITY_FEES_FAQ } from "./faq";
import { burnAndMoves, countText, gossipPrices, hypeText, newestReadAt, priorityUse, shareText } from "./model";
import { payersDailyLine } from "./payers-daily";
import { BurnPanel } from "./panels/BurnPanel";
import { FillsPanel } from "./panels/FillsPanel";
import { GlancePanel } from "./panels/GlancePanel";
import { GossipAuctionsPanel } from "./panels/GossipAuctionsPanel";
import { GossipCostsPanel } from "./panels/GossipCostsPanel";
import { GossipWinnersPanel } from "./panels/GossipWinnersPanel";
import { MovesPanel } from "./panels/MovesPanel";
import { PayersByDayPanel } from "./panels/PayersByDay";
import { PayersPanel } from "./panels/PayersPanel";
import { UsePanel } from "./panels/UsePanel";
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
  const moves = data?.daily.data ? burnAndMoves(data.daily.data.days) : null;
  const use = data?.daily.data ? priorityUse(data.daily.data.days) : null;
  return {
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

/**
 * The Priority fees Overview. One read (`/priority-fees/overview`, every 20 s while mounted, a 304 when nothing changed)
 * feeds every panel and the Report but one, the payers day by day, which has its own read (once every 10 min); the switches read nothing. Order priority first (glance, burn, use, payers, fills), the
 * gossip priority apart (auctions running, winners). A block the back could not read is one line, never an empty box. On
 * a phone the glance is open and every other panel is folded under its summary.
 */
function PriorityFeesBody() {
  useTopOnViewSwitch();
  const phone = useIsPhone();
  const hook = usePriorityFeesOverview();
  const read = useReadState(hook);
  const payersDaily = useReadState(usePayersDaily());
  const data = read.data;
  const summary = summaries(data);
  const payersLine = payersDailyLine(payersDaily.data) !== null;
  const topTen = payersDaily.data?.block.data?.summary.topTen ?? null;

  useReportReadTime(data ? newestReadAt(data) : null);
  const section = SECTION ? rebuiltGroup(SECTION) : undefined;
  if (!section) return null;

  const retry = read.refetch;
  const lineOf = (block: Block<unknown> | undefined) => data !== null && block !== undefined && block.data === null;
  const failed = data === null && read.hasError && !read.isLoading;
  const lines = {
    glance: lineOf(data?.window24h) && lineOf(data?.window7d),
    burn: lineOf(data?.hourly) && lineOf(data?.daily),
    moves: lineOf(data?.daily),
    use: lineOf(data?.daily),
    payers: lineOf(data?.payers24h) && lineOf(data?.payers7d),
    fills: lineOf(data?.fills),
    auctions: lineOf(data?.gossipLive),
    // The Gossip winners line speaks for the block; a back older than the prices gives none, so no panel.
    costs: lineOf(data?.gossipCycles) || (data?.gossipCycles.data != null && data.gossipCycles.data.costs === undefined),
    winners: lineOf(data?.gossipCycles),
  };
  const nodes = {
    glance: lines.glance ? <BlockLine name="The glance figures" block={data?.window24h} onRetry={retry} /> : <GlancePanel read={read} />,
    burn: lines.burn ? <BlockLine name="The burn over time" block={data?.daily} onRetry={retry} /> : <BurnPanel read={read} />,
    moves: lines.moves ? <BlockLine name="The burn against the range of BTC" block={data?.daily} onRetry={retry} /> : <MovesPanel read={read} />,
    use: lines.use ? <BlockLine name="The share of the fills that pay" block={data?.daily} onRetry={retry} /> : <UsePanel read={read} />,
    payers: lines.payers ? <BlockLine name="The payers" block={data?.payers24h} onRetry={retry} /> : <PayersPanel read={read} />,
    fills: lines.fills ? <BlockLine name="The fills paying priority" block={data?.fills} onRetry={retry} /> : <FillsPanel read={read} />,
    auctions: lines.auctions ? <BlockLine name="The gossip auctions" block={data?.gossipLive} onRetry={retry} /> : <GossipAuctionsPanel read={read} />,
    costs: lines.costs ? null : <GossipCostsPanel read={read} />,
    winners: lines.winners ? <BlockLine name="The gossip winners" block={data?.gossipCycles} onRetry={retry} /> : <GossipWinnersPanel read={read} />,
  };
  const folded = (title: string, text: string, node: ReactNode, isLine: boolean) =>
    isLine ? node : (
      <PhoneFold title={title} summary={text}>
        {node}
      </PhoneFold>
    );
  const alone = (node: ReactNode, isLine: boolean) => (isLine ? node : <PanelRow variant="full">{node}</PanelRow>);
  return (
    <>
      <SectionHeader section={section} title="Priority fees" photo={PERPETUALS_PHOTO} activeHref="/priority-fees" />
      <ScreenOnly>
        <PanelStack>
          {failed ? (
            <StatusLine title="Priority fees could not be read" action={{ label: "Retry", onClick: retry }}>
              The overview did not come back. It is asked again by itself.
            </StatusLine>
          ) : phone ? (
            <>
              {alone(nodes.glance, lines.glance)}
              {folded("Burn over time", summary.burn, nodes.burn, lines.burn)}
              {folded("Burn when BTC moves", summary.moves, nodes.moves, lines.moves)}
              {folded("Fills and addresses that pay", summary.use, nodes.use, lines.use)}
              {folded("Payers", summary.payers, nodes.payers, lines.payers)}
              {folded("Who pays, day by day", topTen === null ? "The largest payers over time" : `Ten addresses pay ${shareText(topTen)} on a median day`, <PayersByDayPanel read={payersDaily} />, payersLine)}
              {folded("Fills paying priority", summary.fills, nodes.fills, lines.fills)}
              {folded("Gossip auctions", summary.auctions, nodes.auctions, lines.auctions)}
              {!lines.costs && folded("Gossip auction prices", summary.costs, nodes.costs, false)}
              {folded("Gossip winners", summary.winners, nodes.winners, lines.winners)}
            </>
          ) : (
            <>
              {alone(nodes.glance, lines.glance)}
              {alone(nodes.burn, lines.burn)}
              {alone(nodes.moves, lines.moves)}
              {alone(nodes.use, lines.use)}
              {alone(nodes.payers, lines.payers)}
              {alone(<PayersByDayPanel read={payersDaily} />, payersLine)}
              {alone(nodes.fills, lines.fills)}
              {alone(nodes.auctions, lines.auctions)}
              {!lines.costs && alone(nodes.costs, false)}
              {alone(nodes.winners, lines.winners)}
            </>
          )}
          <Faq items={PRIORITY_FEES_FAQ} />
        </PanelStack>
      </ScreenOnly>
      <ReportOnly>
        <PanelStack>{data ? <PriorityFeesReport data={data} payersDaily={payersDaily.data} onRetry={retry} /> : <ReportWaiting failed={read.hasError && !read.isLoading} onRetry={retry} loadingText="Reading the figures" />}</PanelStack>
      </ReportOnly>
    </>
  );
}

/** The page of `/priority-fees`: the Overview of the Priority fees section, in a view mode the server read from the address. */
export function PriorityFeesOverviewPage({ initialView }: { initialView: ViewMode }) {
  return (
    <ViewModeProvider initial={initialView}>
      <PriorityFeesBody />
    </ViewModeProvider>
  );
}
