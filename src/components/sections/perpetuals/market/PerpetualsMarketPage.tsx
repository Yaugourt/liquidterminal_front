"use client";

import { useMemo, useState } from "react";
import { Faq } from "@/components/socle/Faq";
import { PERPETUALS_PHOTO } from "@/components/socle/photos/perpetuals";
import { PanelBoard, type BoardPanel, type BoardRow } from "@/components/socle/PanelBoard";
import { PanelRow, PanelStack } from "@/components/socle/PanelRow";
import { usePanelView } from "@/components/socle/PanelView";
import type { PanelView } from "@/components/socle/panel-view";
import { SectionHeader } from "@/components/socle/SectionHeader";
import { ReportOnly, ScreenOnly, ViewModeProvider } from "@/components/socle/ViewMode";
import type { ViewMode } from "@/components/socle/view-mode";
import { formatCount, formatFundingYearPercent, formatMarketPrice, formatPct, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import { formatUtcClock, formatUtcDay } from "@/lib/formatters/dateFormatting";
import { HL_SECTIONS, rebuiltGroup } from "@/lib/sidebar-config";
import { UNKNOWN_MARKET_REASON, usePerpsMarket } from "@/services/perps";
import { PhoneFold, useIsPhone } from "../shared/checkup/PhoneFold";
import { StatusLine } from "../shared/checkup/StatusLine";
import { WhenVisible } from "../shared/checkup/WhenVisible";
import { marketText } from "../shared/labels";
import { useMatchedReadState } from "../shared/read";
import { ReportWaiting } from "../shared/report-parts";
import { useMinWidth } from "../shared/useMinWidth";
import { useTopOnViewSwitch } from "../shared/useTopOnViewSwitch";
import { DEFAULT_FLOOR, DEFAULT_WINDOW } from "../order-flow/model";
import { MARKET_FAQ } from "./faq";
import { MarketBar } from "./MarketBar";
import { ChangesPanel } from "./panels/ChangesPanel";
import { ClosedPanel } from "./panels/ClosedPanel";
import { CostHistoryPanel } from "./panels/CostHistoryPanel";
import { CostPanel } from "./panels/CostPanel";
import { LiquidationsPanel } from "./panels/LiquidationsPanel";
import { PricePanel } from "./panels/PricePanel";
import { RatesPanel } from "./panels/RatesPanel";
import { RibbonPanel } from "./panels/RibbonPanel";
import { TradersPanel } from "./panels/TradersPanel";
import { TradesPanel, type TradesSelection } from "./panels/TradesPanel";
import { TwapsPanel } from "./panels/TwapsPanel";
import { MarketReport } from "./report/MarketReport";
import { ReadsProvider, useReportedRead } from "./reads";

const PERPETUALS = HL_SECTIONS.find((section) => section.id === "perpetuals");

/** The reason the back gives for a market whose closed trades are switched off for the public: the page leaves the panel out. */
const CLOSED_OFF = "MARKET_CLOSED_OFF";

/** Two figure rows side by side need this much width; under it the panels of a pair stack, each at the full width. */
const PAIR_FROM = 1400;

/** Height the page keeps for a history panel until its place is near the screen: about what the panel is. */
const HISTORY_HEIGHT = 420;

const whenText = (ms: number) => `${formatUtcDay(ms)} ${formatUtcClock(ms)} UTC`;

/**
 * The page of one perpetual market. The live read (`/perps/market/:id`, every 15 seconds) feeds the figures, the large
 * trades, the TWAPs, the closed trades and the changes; each history (price, funding, open interest, the cost of
 * trading, liquidations) and the top traders read their own route, only while their panel is on screen (a phone asks
 * when a panel is opened). A panel that cannot exist for this market is left out, or is one status line.
 */
function MarketBody({ market }: { market: string }) {
  useTopOnViewSwitch();
  const phone = useIsPhone();
  const view = usePanelView();
  const paired = useMinWidth(PAIR_FROM);
  const [trades, setTrades] = useState<TradesSelection>({ window: DEFAULT_WINDOW, floor: DEFAULT_FLOOR });
  const hook = usePerpsMarket(market, trades.window);
  const read = useMatchedReadState(hook, (answer) => answer.market.toLowerCase() === market.toLowerCase());
  const tradesRead = useMatchedReadState(hook, (answer) => answer.market.toLowerCase() === market.toLowerCase() && answer.window === trades.window);
  const answer = read.data;
  const rowBlock = answer?.row ?? null;
  useReportedRead("live", rowBlock?.readAt ?? null);

  const isNative = !market.includes(":");
  const onTrades = useMemo(() => (change: Partial<TradesSelection>) => setTrades((current) => ({ ...current, ...change })), []);
  const section = PERPETUALS ? rebuiltGroup(PERPETUALS) : undefined;
  if (!section) return null;

  const row = rowBlock?.data?.row ?? null;
  const unknown = answer !== null && rowBlock !== null && rowBlock.reasons.includes(UNKNOWN_MARKET_REASON);
  const events = answer?.events ?? null;
  const closed = answer?.closed ?? null;
  const showClosed = closed !== null && !closed.reasons.includes(CLOSED_OFF);
  const closedMissing = showClosed && closed.status === "unavailable";

  const header = <SectionHeader section={section} title="Perpetuals" photo={PERPETUALS_PHOTO} activeHref="/perpetuals/markets" />;

  if (unknown) {
    return (
      <>
        {header}
        <MarketBar market={market} category={null} />
        <PanelStack>
          <StatusLine title="Unknown market">{`${market} is not a perpetual market on Hyperliquid, or has been delisted. Open the Markets tab, or switch market, to find the one you want.`}</StatusLine>
        </PanelStack>
      </>
    );
  }

  // Until the live read answers, nothing else asks for anything: a market the list does not know has no history to read.
  if (answer === null && !read.hasError) {
    return (
      <>
        {header}
        <MarketBar market={market} category={null} />
        <PanelStack>
          <PanelRow variant="full">
            <RibbonPanel read={read} market={market} />
          </PanelRow>
        </PanelStack>
      </>
    );
  }

  const changes =
    events !== null && events.status !== "unavailable" && events.data !== null ? (
      events.data.rows.length > 0 ? (
        <ChangesPanel read={read} market={market} />
      ) : events.data.since !== null ? (
        <StatusLine title="No change seen">{`${marketText(market)} has had no listing, leverage, margin or cap change since the journal began, ${whenText(events.data.since)}.`}</StatusLine>
      ) : null
    ) : null;

  const lazy = (node: React.ReactNode, height = HISTORY_HEIGHT) => <WhenVisible height={height}>{node}</WhenVisible>;
  const price = row?.markPx ?? null;
  // On a phone a fold mounts its panel when it opens. In Charts and in Tables the folds start open, so a panel that
  // owns a read still waits for its place to come on screen.
  const folded = (title: string, summary: string, node: React.ReactNode, reads = false, height = HISTORY_HEIGHT) =>
    phone ? (
      <PhoneFold title={title} summary={summary}>
        {reads && view !== "both" ? lazy(node, height) : node}
      </PhoneFold>
    ) : reads ? (
      lazy(node, height)
    ) : (
      node
    );

  const priceCost: BoardPanel[] = [
    {
      key: "price",
      kind: "chart",
      node: phone ? folded("Price", price === null ? "Hourly mark price" : `${formatMarketPrice(price)}, ${formatPct(row?.chg24h, { signed: true, decimals: 2 })} in 24 hours`, <PricePanel market={market} mark={price} />, true) : <PricePanel market={market} mark={price} />,
    },
    { key: "cost", kind: "table", node: phone ? folded("Cost to trade", "Spread, depth and the cost of an order", <CostPanel market={market} />, true, 320) : <CostPanel market={market} /> },
  ];
  const rates: BoardPanel = {
    key: "rates",
    kind: "chart",
    size: "wide",
    node: folded("Funding and open interest", row?.fundingYr == null ? "Hourly history" : `Funding ${formatFundingYearPercent(row.fundingYr)} a year, ${formatUsdFigure(row.oiUsd)} open`, <RatesPanel market={market} fundingYr={row?.fundingYr ?? null} />, true),
  };
  const histories: BoardPanel[] = [
    { key: "cost-history", kind: "chart", node: folded("Cost history", "Hourly spread, depth and cost", <CostHistoryPanel market={market} />, true) },
    { key: "liquidations", kind: "chart", node: folded("Liquidations", "Longs and shorts liquidated", <LiquidationsPanel market={market} />, true) },
  ];
  const trading: BoardPanel = { key: "trades", kind: "table", node: folded("Large trades", "Trades of $100K and over", <TradesPanel read={tradesRead} selection={trades} onSelect={onTrades} market={market} />) };
  const twaps: BoardPanel = {
    key: "twaps",
    kind: "table",
    node: folded("TWAPs", answer?.twaps.data ? `${formatCount(answer.twaps.data.running)} running, ${formatCount(answer.twaps.data.started)} started in 24 hours` : "Running orders", <TwapsPanel read={read} market={market} />),
  };
  // Figures and a split bar each: in Charts as in Tables.
  const holders: BoardPanel[] = [
    ...(showClosed && !closedMissing ? [{ key: "closed", kind: "mixed" as const, size: "medium" as const, node: folded("Closed trades", "Round trips, all time", <ClosedPanel read={read} market={market} />) }] : []),
    ...(isNative ? [{ key: "traders", kind: "mixed" as const, size: "medium" as const, node: folded("Top traders", "What the leaderboard wallets hold", <TradersPanel market={market} />, true, 220) }] : []),
  ];
  const journal: BoardPanel[] = changes ? [{ key: "changes", kind: "table", size: "medium", node: folded("Changes", events?.data?.rows.length ? `${formatCount(events.data.rows.length)} on record` : "Journal", changes) }] : [];
  const missingLine: BoardPanel[] = closedMissing ? [{ key: "closed-missing", kind: "mixed", node: <StatusLine title="Closed trades not available">{`The provider has no closed trades for ${marketText(market)} yet.`}</StatusLine> }] : [];

  const alone = (panel: BoardPanel): BoardRow => ({ variant: "full", panels: [panel] });
  const rows: BoardRow[] = [
    alone({ key: "ribbon", kind: "figures", node: <RibbonPanel read={read} market={market} /> }),
    // On a phone every panel is its own fold, one under the other.
    ...(phone
      ? [...priceCost, rates, ...histories, trading, twaps, ...holders, ...journal].map(alone)
      : [
          { variant: "main-side" as const, align: "start" as const, panels: priceCost },
          alone(rates),
          { variant: paired ? ("halves" as const) : ("full" as const), align: "start" as const, panels: histories },
          alone(trading),
          alone(twaps),
          { variant: paired && holders.length === 2 ? ("halves" as const) : ("full" as const), align: "start" as const, panels: holders },
          { variant: "full" as const, panels: journal },
        ]),
    { variant: "full", panels: missingLine },
  ];

  return (
    <>
      {header}
      <MarketBar market={market} category={row?.category ?? null} />
      <ScreenOnly>
        <PanelStack>
          <PanelBoard rows={rows} />
          <Faq items={MARKET_FAQ} />
        </PanelStack>
      </ScreenOnly>
      <ReportOnly>
        <PanelStack>
          {answer ? <MarketReport market={market} answer={answer} /> : <ReportWaiting failed={read.hasError && !read.isLoading} onRetry={read.refetch} loadingText="Reading the market" />}
        </PanelStack>
      </ReportOnly>
    </>
  );
}

/** The page of `/perpetuals/[coin]`: one market, in a view mode the server read from the address. */
export function PerpetualsMarketPage({ market, initialView, initialShow }: { market: string; initialView: ViewMode; initialShow: PanelView }) {
  return (
    <ViewModeProvider initial={initialView} show={initialShow}>
      <ReadsProvider>
        <MarketBody market={market} />
      </ReadsProvider>
    </ViewModeProvider>
  );
}
