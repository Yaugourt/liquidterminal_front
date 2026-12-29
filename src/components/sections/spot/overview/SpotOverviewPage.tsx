"use client";

import type { ReactNode } from "react";
import { Faq } from "@/components/socle/Faq";
import { useReportReadTime } from "@/components/socle/page-chrome";
import { PERPETUALS_PHOTO } from "@/components/socle/photos/perpetuals";
import { PanelRow, PanelStack } from "@/components/socle/PanelRow";
import { SectionHeader } from "@/components/socle/SectionHeader";
import { ReportOnly, ScreenOnly, ViewModeProvider } from "@/components/socle/ViewMode";
import type { ViewMode } from "@/components/socle/view-mode";
import { formatCount, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import { HL_SECTIONS, rebuiltGroup } from "@/lib/sidebar-config";
import { useSpotOverview, type Block, type SpotOverview } from "@/services/spot";
import { usePerpGap } from "@/services/spot/perp-gap";
import { MissingLine } from "../../hip4/shared/MissingLine";
import { PhoneFold, useIsPhone } from "../../perpetuals/shared/checkup/PhoneFold";
import { StatusLine } from "../../perpetuals/shared/checkup/StatusLine";
import { useReadState } from "../../perpetuals/shared/read";
import { ReportWaiting } from "../../perpetuals/shared/report-parts";
import { useTopOnViewSwitch } from "../../perpetuals/shared/useTopOnViewSwitch";
import { hypeAmount, pairText, shareText } from "../shared/labels";
import { SPOT_REASON_TEXT } from "../shared/reasons";
import { PERP_GAP_FAQ, SPOT_FAQ } from "./faq";
import { auctionPrice } from "../shared/auction";
import { bridgedState, dayTotal, daysDrawable, newestReadAt } from "./model";
import { bpFigure, gapHours, gapSummary, PERP_GAP_EMPTY } from "./paid/model";
import { PerpGapPanel } from "./paid/PerpGapPanel";
import { AuctionPanel } from "./panels/AuctionPanel";
import { BridgedPanel } from "./panels/BridgedPanel";
import { DaysPanel } from "./panels/DaysPanel";
import { DeploysPanel } from "./panels/DeploysPanel";
import { GlancePanel } from "./panels/GlancePanel";
import { MoversPanel } from "./panels/MoversPanel";
import { QuotesPanel } from "./panels/QuotesPanel";
import { TokensPanel } from "./panels/TokensPanel";
import { SpotReport } from "./report/SpotReport";
import { BRIDGED_WAIT, bridgedReady } from "../shared/figures";

const SPOT = HL_SECTIONS.find((section) => section.id === "spot");

/** The summary line a phone shows on a collapsed panel (one short line of figures). */
function summaries(data: SpotOverview | null) {
  const last = data?.days.data?.points.at(-1);
  const mover = data?.movers.data?.floors[0]?.gainers[0];
  const token = data?.tokens.data?.rows[0];
  const quote = data?.quotes.data?.rows[0];
  const bridged = data?.bridged.data;
  const deploy = data?.deploys.data?.rows[0];
  const auction = data?.auction.data;
  const price = auction ? auctionPrice(auction) : null;
  return {
    days: last ? `Last full day ${formatUsdFigure(dayTotal(last))}` : "Volume per UTC day",
    movers: mover ? `${pairText(mover)} rose most` : "Largest rises and falls",
    tokens: token && token.share !== null ? `${token.token.name} ${shareText(token.share)} of volume` : "The most traded tokens",
    quotes: quote && quote.share !== null ? `${quote.token.name} ${shareText(quote.share)} of volume` : "What the pairs are quoted in",
    bridged: bridged && bridged.share !== null && bridgedState(bridged) !== "unread" ? `${bridgedState(bridged) === "floor" ? "At least " : ""}${shareText(bridged.share)} of volume` : bridged && !bridgedReady(bridged) ? `Share: ${BRIDGED_WAIT.words}` : "The bridged tokens",
    deploys: deploy ? `Newest: ${deploy.token.name}, ${formatCount(data?.deploys.data?.rows.length ?? 0)} listed` : "The newest tokens",
    auction: price && price.value !== null ? `${price.label} ${hypeAmount(price.value)} HYPE` : "The current slot",
  };
}

/**
 * The Spot Overview. One read (`/spot/overview`, every 60 s while mounted, a 304 when nothing changed) feeds every panel
 * and the Report, so the switches and the Screen / Report toggle never read again. A block the back could not read is one
 * line, never an empty box, and a failure of the whole read is one line with a Retry. On a phone the ribbon comes first
 * and every other panel is folded.
 */
function SpotBody() {
  useTopOnViewSwitch();
  const phone = useIsPhone();
  const hook = useSpotOverview();
  const read = useReadState(hook);
  const data = read.data;
  const summary = summaries(data);
  // Spot against perp is a paid read with its own route; a back without it answers `block: null`.
  const perpGap = useReadState(usePerpGap());

  useReportReadTime(data ? newestReadAt(data) : null);
  const section = SPOT ? rebuiltGroup(SPOT) : undefined;
  if (!section) return null;

  const retry = read.refetch;
  const lineOf = (block: Block<unknown> | undefined) => data !== null && block !== undefined && block.data === null;
  const failed = data === null && read.hasError && !read.isLoading;

  const line = (name: string, block: Block<unknown> | undefined, plural = false) => <MissingLine name={name} plural={plural} block={block} onRetry={retry} />;
  // The ribbon holds two blocks: it is a line only when both are unreadable.
  const glanceLine = lineOf(data?.glance) && lineOf(data?.fees);
  // The volume by day without a single day yet is one line too: the first fill takes a while after a start of the service.
  const days = data?.days.data ?? null;
  const daysCold = days !== null && !daysDrawable(days);
  const daysLine = lineOf(data?.days) || daysCold;
  const moversLine = lineOf(data?.movers);
  const tokensLine = lineOf(data?.tokens);
  const quotesLine = lineOf(data?.quotes);
  const bridgedLine = lineOf(data?.bridged);
  const deploysLine = lineOf(data?.deploys);
  const auctionLine = lineOf(data?.auction);

  const glanceNode = glanceLine ? line("The glance figures", data?.glance, true) : <GlancePanel read={read} />;
  const daysNode = daysCold ? (
    <StatusLine title="Volume by day is not read yet">
      {`${formatCount(days.pairsRead)} of ${formatCount(days.pairsTotal)} pairs have their daily candles. It is read again by itself.`}
    </StatusLine>
  ) : daysLine ? (
    data?.days.reasons.includes("SPOT_DAYS_OFF") ? (
      <StatusLine title="Volume by day is not read">{SPOT_REASON_TEXT.SPOT_DAYS_OFF}</StatusLine>
    ) : (
      line("Volume by day", data?.days)
    )
  ) : (
    <DaysPanel read={read} />
  );
  const moversNode = moversLine ? line("The movers", data?.movers, true) : <MoversPanel read={read} />;
  const tokensNode = tokensLine ? line("The volume by token", data?.tokens) : <TokensPanel read={read} />;
  const quotesNode = quotesLine ? line("The quote assets", data?.quotes, true) : <QuotesPanel read={read} />;
  const bridgedNode = bridgedLine ? line("The bridged assets", data?.bridged, true) : <BridgedPanel read={read} />;
  const deploysNode = deploysLine ? line("The latest deploys", data?.deploys, true) : <DeploysPanel read={read} />;
  const auctionNode = auctionLine ? line("The deploy auction", data?.auction) : <AuctionPanel read={read} />;

  /** A phone folds a panel under its summary; a line is shown as it is. */
  const folded = (title: string, summaryText: string, node: ReactNode, isLine: boolean) =>
    isLine ? node : (
      <PhoneFold title={title} summary={summaryText}>
        {node}
      </PhoneFold>
    );
  /** A panel alone on its row. A line already spans the page, so it is not wrapped. */
  const alone = (node: ReactNode, isLine: boolean) => (isLine ? node : <PanelRow variant="full">{node}</PanelRow>);

  const gapBlock = perpGap.data?.block;
  const hasGap = gapBlock !== null;
  const btc = gapBlock?.data?.pairs.find((pair) => pair.id === "BTC") ?? gapBlock?.data?.pairs[0];
  const gap = btc ? gapSummary(gapHours(btc)) : null;
  const gapNode = hasGap ? <PerpGapPanel read={perpGap} /> : null;
  const gapWords = gap && btc ? `${btc.token} ${bpFigure(gap.latest.bp)} against the perp` : (gapBlock && PERP_GAP_EMPTY[gapBlock.reasons[0]]) || "Is spot cheaper than the perp?";

  return (
    <>
      <SectionHeader section={section} title="Spot" photo={PERPETUALS_PHOTO} activeHref="/spot" />
      <ScreenOnly>
        <PanelStack>
          {failed ? (
            <StatusLine title="Spot could not be read" action={{ label: "Retry", onClick: retry }}>
              The overview did not come back. It is asked again by itself.
            </StatusLine>
          ) : (
            <>
              {alone(glanceNode, glanceLine)}
              {phone ? (
                <>
                  {folded("Volume by day", summary.days, daysNode, daysLine)}
                  {folded("Movers", summary.movers, moversNode, moversLine)}
                  {folded("Volume by token", summary.tokens, tokensNode, tokensLine)}
                  {folded("Quote assets", summary.quotes, quotesNode, quotesLine)}
                  {folded("Bridged assets", summary.bridged, bridgedNode, bridgedLine)}
                  {folded("Latest deploys", summary.deploys, deploysNode, deploysLine)}
                  {folded("Deploy auction", summary.auction, auctionNode, auctionLine)}
                  {hasGap && folded("Spot against perp", gapWords, gapNode, false)}
                </>
              ) : (
                <>
                  {daysLine || moversLine ? (
                    <>
                      {alone(daysNode, daysLine)}
                      {alone(moversNode, moversLine)}
                    </>
                  ) : (
                    <PanelRow variant="main-side">
                      {daysNode}
                      {moversNode}
                    </PanelRow>
                  )}
                  {tokensLine || quotesLine || bridgedLine ? (
                    <>
                      {alone(tokensNode, tokensLine)}
                      {alone(quotesNode, quotesLine)}
                      {alone(bridgedNode, bridgedLine)}
                    </>
                  ) : (
                    <PanelRow variant="main-side">
                      {tokensNode}
                      {/* Two panels on the side: the second takes what is left, so the row ends on one line. */}
                      <div className="flex min-w-0 flex-col gap-[var(--page-gut)] [&>*:last-child]:flex-1">
                        {quotesNode}
                        {bridgedNode}
                      </div>
                    </PanelRow>
                  )}
                  {deploysLine || auctionLine ? (
                    <>
                      {alone(deploysNode, deploysLine)}
                      {alone(auctionNode, auctionLine)}
                    </>
                  ) : (
                    <PanelRow variant="main-side">
                      {deploysNode}
                      {auctionNode}
                    </PanelRow>
                  )}
                  {hasGap && <PanelRow variant="full">{gapNode}</PanelRow>}
                </>
              )}
            </>
          )}
          <Faq items={gap ? [...SPOT_FAQ, PERP_GAP_FAQ] : SPOT_FAQ} />
        </PanelStack>
      </ScreenOnly>
      <ReportOnly>
        <PanelStack>{data ? <SpotReport data={data} perpGap={perpGap.data} onRetry={retry} /> : <ReportWaiting failed={read.hasError && !read.isLoading} onRetry={retry} loadingText="Reading the figures" />}</PanelStack>
      </ReportOnly>
    </>
  );
}

/** The page of `/spot`: the Overview tab of the Spot section, in a view mode the server read from the address. */
export function SpotOverviewPage({ initialView }: { initialView: ViewMode }) {
  return (
    <ViewModeProvider initial={initialView}>
      <SpotBody />
    </ViewModeProvider>
  );
}
