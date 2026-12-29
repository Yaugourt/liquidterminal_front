"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Faq } from "@/components/socle/Faq";
import { useReportReadTime } from "@/components/socle/page-chrome";
import { PERPETUALS_PHOTO } from "@/components/socle/photos/perpetuals";
import { PanelRow, PanelStack } from "@/components/socle/PanelRow";
import { SectionHeader } from "@/components/socle/SectionHeader";
import { ReportOnly, ScreenOnly, ViewModeProvider } from "@/components/socle/ViewMode";
import type { ViewMode } from "@/components/socle/view-mode";
import { formatCount } from "@/lib/formatters/numberFormatting";
import { HL_SECTIONS, rebuiltGroup } from "@/lib/sidebar-config";
import { usePerpsLiquidity, type LiquidityScope } from "@/services/perps";
import { useStopBook } from "@/services/perps/stop-book";
import { useMatchedReadState, useReadState } from "../shared/read";
import { ReportWaiting } from "../shared/report-parts";
import { marketText } from "../shared/labels";
import { useTopOnViewSwitch } from "../shared/useTopOnViewSwitch";
import { LIQUIDITY_FAQ, STOP_BOOK_FAQ } from "./faq";
import { readBooks } from "./stop-book";
import { DEFAULT_COST_SIZE, DEFAULT_HISTORY_HOURS, DEFAULT_BAND, defaultHistoryMarket, marketsOf, matchMarket, MIN_PRICED_TO_RANK, newestRead, pricedMarkets, type CostSize, type HistorySelection } from "./model";
import { DexPanel } from "./panels/DexPanel";
import { HistoryLine, HistoryPanel, HistoryProbe, historyView, type HistoryRead } from "./panels/HistoryPanel";
import { DEFAULT_FILTERS, MarketsSection, type MarketFilters } from "./panels/MarketsPanel";
import { RankPanel } from "./panels/RankPanel";
import { RibbonPanel } from "./panels/RibbonPanel";
import { StopBookPanel } from "./panels/StopBookPanel";
import { PhoneFold, useIsPhone } from "../shared/checkup/PhoneFold";
import { LiquidityReport } from "./report/LiquidityReport";
import { StatusLine } from "../shared/checkup/StatusLine";

const PERPETUALS = HL_SECTIONS.find((section) => section.id === "perpetuals");

/** Keeps `?market=` in the address in step with the history's market, so the page can be linked to and reloaded on it. */
function writeMarketToAddress(market: string) {
  const url = new URL(window.location.href);
  url.searchParams.set("market", market);
  window.history.replaceState(window.history.state, "", url);
}

/**
 * The Liquidity tab of the Perpetuals section. One read (`/perps/liquidity`, once a minute, a 304 most of the time)
 * feeds the ribbon, the ranking, the groups, the table and the Report, so switching view never reads again; the scope
 * (the largest markets or all of them) is the one thing that asks for another answer. The history of one market is
 * read on its own, only while its panel is on screen (a phone asks for it when the panel is opened). A panel with
 * nothing to show yet (a history still being recorded, an order cost that is not read) is a line, not a box.
 */
function LiquidityBody({ initialMarket }: { initialMarket: string | null }) {
  useTopOnViewSwitch();
  const phone = useIsPhone();
  const [scope, setScope] = useState<LiquidityScope>("top");
  const [filters, setFilters] = useState<MarketFilters>(DEFAULT_FILTERS);
  const [rankSize, setRankSize] = useState<CostSize>(DEFAULT_COST_SIZE);
  const [chosen, setChosen] = useState<string | null>(null);
  const [history, setHistory] = useState<Omit<HistorySelection, "market">>({ hours: DEFAULT_HISTORY_HOURS, measure: "spread", band: DEFAULT_BAND, size: DEFAULT_COST_SIZE });
  const [historyReadAt, setHistoryReadAt] = useState<number | null>(null);

  const hook = usePerpsLiquidity(scope);
  const read = useReadState(hook);
  const matched = useMatchedReadState(hook, (answer) => answer.scope === scope);
  const answer = matched.data;
  const rows = answer?.rows.data ?? null;
  const markets = useMemo(() => (rows ? marketsOf(rows, answer?.cost.data ?? null) : []), [rows, answer]);
  const market = matchMarket(markets, chosen) ?? matchMarket(markets, initialMarket) ?? defaultHistoryMarket(markets);
  const live = markets.find((entry) => entry.id === market) ?? null;
  const selection: HistorySelection | null = market ? { market, ...history } : null;

  // A door to a market outside the largest ones (`?market=`) opens on every market once, instead of falling back to another.
  const scopeAdjusted = useRef(false);
  useEffect(() => {
    if (scopeAdjusted.current || !initialMarket || scope !== "top" || !rows) return;
    scopeAdjusted.current = true;
    if (matchMarket(markets, initialMarket) === null) setScope("all");
  }, [initialMarket, scope, rows, markets]);

  const onSelect = useCallback((change: Partial<HistorySelection>) => {
    const { market: next, ...rest } = change;
    if (next !== undefined) {
      setChosen(next);
      writeMarketToAddress(next);
    }
    if (Object.keys(rest).length > 0) setHistory((current) => ({ ...current, ...rest }));
  }, []);
  const reportOnRead = useCallback((readAt: number | null) => setHistoryReadAt(readAt), []);
  const onFilters = useCallback((change: Partial<MarketFilters>) => setFilters((current) => ({ ...current, ...change })), []);

  const stopBook = useReadState(useStopBook());
  const books = useMemo(() => readBooks(stopBook.data), [stopBook.data]);
  // A backend without the route: no panel.
  const stopsThere = stopBook.data?.route !== false;

  useReportReadTime(answer ? Math.max(newestRead(answer), historyReadAt ?? 0) : null);
  const section = PERPETUALS ? rebuiltGroup(PERPETUALS) : undefined;
  if (!section) return null;

  const priced = pricedMarkets(markets).length;
  const showRank = priced >= MIN_PRICED_TO_RANK;
  const dexCount = answer?.groups.data?.byDex.length ?? 0;
  const restOff = scope === "all" && (answer?.rows.reasons.includes("LIQUIDITY_REST_OFF") ?? false);
  const noCost = rows !== null && rows.withRead > 0 && priced === 0;
  const rank = (wide: boolean) => <RankPanel read={matched} size={rankSize} onSize={setRankSize} wide={wide} />;

  const historyBlock = (hread: HistoryRead) => {
    if (!selection) return null;
    const view = historyView(hread, selection.market);
    return (
      <>
        <HistoryLine view={view} markets={markets} market={selection.market} onMarket={(next) => onSelect({ market: next })} onRetry={hread.refetch} />
        {view.kind !== "line" && <HistoryPanel read={hread} view={view} markets={markets} live={live} selection={selection} onSelect={onSelect} />}
      </>
    );
  };

  return (
    <>
      <SectionHeader section={section} title="Perpetuals" photo={PERPETUALS_PHOTO} activeHref="/perpetuals/liquidity" />
      <ScreenOnly>
        <PanelStack>
          <PanelRow variant="full">
            <RibbonPanel read={matched} scope={scope} onScope={setScope} />
          </PanelRow>
          {restOff && rows && (
            <StatusLine title="Hourly pass is off">{`The markets outside the largest ones are not read at all (${formatCount(rows.markets - rows.withRead)} of ${formatCount(rows.markets)}); only the largest have a read.`}</StatusLine>
          )}
          {noCost && <StatusLine title="Order cost is not read">The paid read of the order cost is switched off, so the cost panels and columns are left out.</StatusLine>}
          {phone ? (
            <>
              {selection && (
                <PhoneFold title="Liquidity history" summary={`${marketText(selection.market)}, hourly spread, depth and cost`}>
                  <HistoryProbe market={selection.market} hours={selection.hours} onRead={reportOnRead}>
                    {historyBlock}
                  </HistoryProbe>
                </PhoneFold>
              )}
              {showRank && (
                <PhoneFold title="Cheapest and costliest" summary={`${formatCount(priced)} markets priced`}>
                  {rank(false)}
                </PhoneFold>
              )}
              {dexCount >= 2 && (
                <PhoneFold title="Liquidity by DEX" summary={`${formatCount(dexCount + 1)} groups`}>
                  <DexPanel read={matched} />
                </PhoneFold>
              )}
            </>
          ) : (
            <>
              {selection && (
                <HistoryProbe market={selection.market} hours={selection.hours} onRead={reportOnRead}>
                  {(hread) => {
                    return (
                      <>
                        {historyBlock(hread)}
                        {showRank && (
                          <PanelRow variant="full" className="items-start">
                            {rank(true)}
                          </PanelRow>
                        )}
                      </>
                    );
                  }}
                </HistoryProbe>
              )}
              {!selection && showRank && (
                <PanelRow variant="full" className="items-start">
                  {rank(true)}
                </PanelRow>
              )}
              {dexCount >= 2 && (
                <PanelRow variant="full">
                  <DexPanel read={matched} />
                </PanelRow>
              )}
            </>
          )}
          {stopsThere &&
            (phone ? (
              <PhoneFold title="Where the stops wait" summary="Stop orders of BTC, ETH and HYPE by price">
                <StopBookPanel read={stopBook} />
              </PhoneFold>
            ) : (
              <PanelRow variant="full">
                <StopBookPanel read={stopBook} />
              </PanelRow>
            ))}
          <PanelRow variant="full">
            <MarketsSection read={matched} filters={filters} onFilters={onFilters} />
          </PanelRow>
          <Faq items={books.length > 0 ? [...LIQUIDITY_FAQ, STOP_BOOK_FAQ] : LIQUIDITY_FAQ} />
        </PanelStack>
      </ScreenOnly>
      <ReportOnly>
        <PanelStack>
          {answer ? <LiquidityReport data={answer} market={market} books={books} onRetry={read.refetch} /> : <ReportWaiting failed={read.hasError && !read.isLoading} onRetry={read.refetch} loadingText="Reading the figures" />}
        </PanelStack>
      </ReportOnly>
    </>
  );
}

/** The page of `/perpetuals/liquidity`: the Liquidity tab, in a view mode and on a market the server read from the address. */
export function PerpetualsLiquidityPage({ initialView, initialMarket }: { initialView: ViewMode; initialMarket: string | null }) {
  return (
    <ViewModeProvider initial={initialView}>
      <LiquidityBody initialMarket={initialMarket} />
    </ViewModeProvider>
  );
}
