"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { useParams } from "next/navigation";
import { Faq } from "@/components/socle/Faq";
import { useReportReadTime } from "@/components/socle/page-chrome";
import { Panel } from "@/components/socle/Panel";
import { PERPETUALS_PHOTO } from "@/components/socle/photos/perpetuals";
import { PanelRow, PanelStack } from "@/components/socle/PanelRow";
import { SectionHeader } from "@/components/socle/SectionHeader";
import { ReportOnly, ScreenOnly, ViewModeProvider } from "@/components/socle/ViewMode";
import type { ViewMode } from "@/components/socle/view-mode";
import { formatCount } from "@/lib/formatters/numberFormatting";
import { HL_SECTIONS, rebuiltGroup } from "@/lib/sidebar-config";
import { SPOT_TOKEN_CODE, useSpotHolders, useSpotToken, type Block, type SpotTokenPage as Page } from "@/services/spot";
import { MissingLine } from "../../hip4/shared/MissingLine";
import { PhoneFold, useIsPhone } from "../../perpetuals/shared/checkup/PhoneFold";
import { StatusLine } from "../../perpetuals/shared/checkup/StatusLine";
import { useReadState, type ReadState } from "../../perpetuals/shared/read";
import { useTopOnViewSwitch } from "../../perpetuals/shared/useTopOnViewSwitch";
import { newestRead } from "../shared/read-times";
import { amountText } from "../shared/labels";
import { SPOT_TOKEN_FAQ } from "./faq";
import { pairSuffix } from "./format";
import { HOLDERS_SHOWN, roleOf, shownPair } from "./model";
import { BookPanel } from "./panels/BookPanel";
import { HoldersPanel, holdersLine } from "./panels/HoldersPanel";
import { NowPanel } from "./panels/NowPanel";
import { OriginPanel } from "./panels/OriginPanel";
import { PairsPanel } from "./panels/PairsPanel";
import { PerpPanel } from "./panels/PerpPanel";
import { PricePanel } from "./panels/PricePanel";
import { QuoteOfPanel } from "./panels/QuoteOfPanel";
import { SupplyPanel } from "./panels/SupplyPanel";
import { TradesPanel } from "./panels/TradesPanel";
import { SpotTokenReport } from "./report/SpotTokenReport";
import { TokenBar } from "./TokenBar";

const SPOT = HL_SECTIONS.find((section) => section.id === "spot");
const BLOCKS = ["head", "pairs", "quoteOf", "trades", "supply", "origin", "perp"] as const;

/** Under this many trades the list is shorter than the ladder beside it: the two are stacked instead. */
const TRADES_BESIDE_BOOK = 9;

/** Two stacks side by side, their last panels stretched so both end on one line; one stack on a narrow screen. */
function Columns({ left, right }: { left: ReactNode; right: ReactNode }) {
  return (
    <div data-token-columns className="grid grid-cols-2 gap-4 max-[1100px]:grid-cols-1 [&>div>*:last-child]:flex-1">
      <div className="flex min-w-0 flex-col gap-4">{left}</div>
      <div className="flex min-w-0 flex-col gap-4">{right}</div>
    </div>
  );
}

/** The panels of a token the page has read. */
function TokenPanels({ read, index, choice }: { read: ReadState<Page>; index: number; choice: string | null }) {
  const phone = useIsPhone();
  const data = read.data as Page;
  const head = data.head.data;
  const role = roleOf(data);
  const pair = shownPair(data, choice);
  const pairs = data.pairs.data?.rows ?? [];
  const name = head?.token.name ?? "the token";
  const holders = useSpotHolders(head?.holdersName ?? null, HOLDERS_SHOWN);

  const line = (title: string, block: Block<unknown>, plural = false) => <MissingLine name={title} plural={plural} block={block} onRetry={read.refetch} />;
  /** A panel of one block, or the line that says the block is not read. */
  const node = (block: Block<unknown>, title: string, panel: ReactNode, plural = false) => (block.data === null ? line(title, block, plural) : panel);
  /** A phone folds a panel under its summary; a line is shown as it is. */
  const folded = (title: string, summary: string, block: Block<unknown> | null, panel: ReactNode, plural = false) =>
    block !== null && block.data === null ? (
      line(title, block, plural)
    ) : (
      <PhoneFold title={title} summary={summary}>
        {panel}
      </PhoneFold>
    );
  const full = (panel: ReactNode) => <PanelRow variant="full">{panel}</PanelRow>;

  const supply = data.supply.data;
  const circulating = supply?.circulating != null ? `${amountText(supply.circulating)} circulating` : "Circulating and maximum";
  const trades = data.trades.data;
  const fillsOff = data.trades.reasons.includes(SPOT_TOKEN_CODE.fillsOff);
  const hasPerp = data.perp.data?.perp != null;
  const tradeCount = trades?.rows.find((entry) => entry.coin === pair?.coin)?.trades.length ?? 0;

  const tradesNode =
    pair === null ? null : data.trades.data === null && fillsOff ? (
      <StatusLine title="The spot trades are switched off">No recent trade is read.</StatusLine>
    ) : (
      <TradesPanel read={read} pair={pair} />
    );
  const bookNode = pair ? <BookPanel key={pair.coin} pair={pair} /> : null;
  const noHolders = head ? holdersLine(head, holders) : null;
  const holdersNode = !head ? null : noHolders ? (
    <StatusLine title={noHolders.title} action={noHolders.retry ? { label: "Retry", onClick: holders.refetch } : undefined}>
      {noHolders.text}
    </StatusLine>
  ) : (
    <HoldersPanel head={head} holders={holders} />
  );
  const supplyNode = node(data.supply, "The supply", <SupplyPanel read={read} unit={name} />);
  const originNode = (split: boolean) => node(data.origin, "The origin", <OriginPanel read={read} split={split} />);
  const perpNode =
    data.perp.data !== null && data.perp.data.perp === null ? (
      <StatusLine title="No perpetual of this name">Spot only.</StatusLine>
    ) : (
      node(data.perp, "The perpetual", <PerpPanel read={read} />)
    );

  // Supply over the perpetual is as tall as a full list of holders. With one of the three missing or short, one of the
  // two stacks would end in a hole: each panel then takes the page's width.
  const sideBySide = role === "base" && data.supply.data !== null && hasPerp && head !== null && !noHolders && (holders.list === null || holders.list.holders.length >= HOLDERS_SHOWN);

  return (
    <>
      {head === null && line("The token's figures", data.head, true)}
      {role === "quote" && head && (
        <StatusLine title={`Quote of ${formatCount(head.quotePairs)} ${head.quotePairs === 1 ? "pair" : "pairs"}, base of none`}>No price, volume, chart or order book of its own.</StatusLine>
      )}
      {role === "none" && <StatusLine title="In no spot pair">No price, volume, chart or order book.</StatusLine>}
      {role === "base" && (
        <>
          {pair && full(<NowPanel read={read} pair={pair} />)}
          {data.pairs.data === null && line("The pairs", data.pairs, true)}
          {pair && full(<PricePanel index={index} pair={pair} />)}
          {pairs.length > 1 &&
            (phone ? (
              folded("Pairs", `${formatCount(pairs.length)} pairs`, data.pairs, <PairsPanel read={read} shown={pair?.coin ?? null} bridged={head?.bridged === true} />, true)
            ) : (
              full(<PairsPanel read={read} shown={pair?.coin ?? null} bridged={head?.bridged === true} />)
            ))}
          {pair &&
            (phone ? (
              <>
                {folded("Order book", pairSuffix(pair.name, "live"), null, bookNode)}
                {folded("Recent trades", trades ? `The last ${formatCount(trades.perPair)}` : "Latest trades", null, tradesNode, true)}
              </>
            ) : (
              // One row in both shapes, so that a longer or shorter list never mounts the book again.
              <PanelRow variant={tradeCount >= TRADES_BESIDE_BOOK ? "halves" : "full"}>
                {bookNode}
                {data.trades.data === null && !fillsOff ? line("The recent trades", data.trades, true) : tradesNode}
              </PanelRow>
            ))}
        </>
      )}
      {(role === "quote" || (role === "base" && head !== null && head.quotePairs > 0)) &&
        (phone ? (
          folded(`Pairs quoted in ${name}`, data.quoteOf.data ? `${formatCount(data.quoteOf.data.pairs)} pairs` : "Pairs", data.quoteOf, <QuoteOfPanel read={read} unit={name} />, true)
        ) : (
          node(data.quoteOf, `The pairs quoted in ${name}`, full(<QuoteOfPanel read={read} unit={name} />), true)
        ))}
      {phone ? (
        <>
          {folded("Supply", circulating, data.supply, <SupplyPanel read={read} unit={name} />)}
          {head && (noHolders ? holdersNode : folded("Holders", "The largest holders", null, holdersNode, true))}
          {role === "base" && (hasPerp ? folded("Spot and perpetual", `${data.perp.data?.perp?.coin} perpetual`, data.perp, <PerpPanel read={read} />) : perpNode)}
          {folded("Origin", "Deploy, deployer, genesis", data.origin, <OriginPanel read={read} split={false} />)}
        </>
      ) : sideBySide ? (
        <>
          <Columns
            left={
              <>
                {supplyNode}
                {perpNode}
              </>
            }
            right={holdersNode}
          />
          {full(originNode(true))}
        </>
      ) : (
        <>
          {full(supplyNode)}
          {holdersNode}
          {role === "base" && full(perpNode)}
          {full(originNode(true))}
        </>
      )}
    </>
  );
}

/**
 * The page of one Spot token. One read (`/spot/token/:index`, every 10 s while mounted, the same object kept while nothing
 * changes) feeds the panels and the Report; the candles, the holders and the live book have their own reads. A block the
 * back could not read is one line, a token that is not found is one line, and a token that has left the list keeps its
 * last figures and says so. On a phone the figures and the chart come first, the other panels are folded.
 */
function SpotTokenBody({ index }: { index: number | null }) {
  useTopOnViewSwitch();
  const hook = useSpotToken(index);
  const { page, missing } = hook;
  const read = useReadState<Page>({ data: page, isLoading: hook.isLoading, error: hook.error, isStale: hook.isStale || (missing !== null && page !== null), refetch: hook.refetch });
  const [choice, setChoice] = useState<string | null>(null);
  useReportReadTime(page ? newestRead(page, BLOCKS) : null);
  const section = SPOT ? rebuiltGroup(SPOT) : undefined;
  if (!section) return null;

  const head = page?.head.data ?? null;
  const pairs = page?.pairs.data?.rows ?? [];
  const shown = page ? (shownPair(page, choice)?.coin ?? null) : null;
  const toList = (
    <Link href="/spot/tokens" className="focus-ring rounded-[2px] text-[13px] font-medium text-text-primary hover:text-brand">
      All tokens
    </Link>
  );

  let notRead: ReactNode = null;
  if (page === null && missing !== null) {
    notRead = (
      <StatusLine title={missing === "bad" ? "Not a token number" : "Token not found"} control={toList}>
        {missing === "bad" ? "The address of a token ends with its number." : "No spot token has this number."}
      </StatusLine>
    );
  } else if (page === null && hook.error && !hook.isLoading) {
    notRead = (
      <StatusLine title="This token could not be read" action={{ label: "Retry", onClick: hook.refetch }}>
        It did not come back. It is asked again by itself.
      </StatusLine>
    );
  }

  return (
    <>
      <SectionHeader section={section} title="Spot" photo={PERPETUALS_PHOTO} activeHref="/spot/tokens" />
      <ScreenOnly>
        <PanelStack>
          {notRead ?? (
            <>
              {index !== null && <TokenBar index={index} head={head} pairs={pairs} shown={shown} onPair={setChoice} />}
              {missing !== null && (
                <StatusLine title="This token is no longer listed" control={toList}>
                  The last figures read are shown.
                </StatusLine>
              )}
              {page === null || index === null ? (
                <>
                  <NowPanel read={read} pair={null} />
                  <Panel id="spot-token-loading" title="Price" source="hyperliquid" readAt={null} status="loading" skeleton="block" reserveHeight={300} capture={false} />
                </>
              ) : (
                <TokenPanels read={read} index={index} choice={choice} />
              )}
            </>
          )}
          <Faq items={SPOT_TOKEN_FAQ} />
        </PanelStack>
      </ScreenOnly>
      <ReportOnly>
        <PanelStack>
          {notRead ?? <SpotTokenReport page={page} index={index} shown={shown} failed={hook.error !== null && !hook.isLoading} onRetry={hook.refetch} />}
        </PanelStack>
      </ReportOnly>
    </>
  );
}

/** The page of `/spot/token/:index`, in a view mode the server read from the address; another number mounts it anew. */
export function SpotTokenPage({ initialView }: { initialView: ViewMode }) {
  const params = useParams<{ index: string }>();
  const raw = params?.index ?? "";
  const index = /^\d{1,6}$/.test(raw) ? Number(raw) : null;
  return (
    <ViewModeProvider initial={initialView}>
      <SpotTokenBody key={raw} index={index} />
    </ViewModeProvider>
  );
}
