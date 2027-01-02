"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { useParams } from "next/navigation";
import { Faq } from "@/components/socle/Faq";
import { useReportReadTime } from "@/components/socle/page-chrome";
import { Panel } from "@/components/socle/Panel";
import { PERPETUALS_PHOTO } from "@/components/socle/photos/perpetuals";
import { PanelBoard, type BoardPanel, type BoardRow } from "@/components/socle/PanelBoard";
import { usePanelShows } from "@/components/socle/PanelView";
import type { PanelKind, PanelView } from "@/components/socle/panel-view";
import { PanelStack } from "@/components/socle/PanelRow";
import { SectionHeader } from "@/components/socle/SectionHeader";
import { ReportOnly, ScreenOnly, ViewModeProvider } from "@/components/socle/ViewMode";
import type { ViewMode } from "@/components/socle/view-mode";
import { formatCount } from "@/lib/formatters/numberFormatting";
import { HL_SECTIONS, rebuiltGroup } from "@/lib/sidebar-config";
import { cn } from "@/lib/utils";
import { SPOT_TOKEN_CODE, useSpotCandles, useSpotHolders, useSpotToken, type Block, type SpotCandleInterval, type SpotTokenPage as Page } from "@/services/spot";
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
import { HourPanel } from "./panels/HourPanel";
import { HoldersPanel, holdersLine } from "./panels/HoldersPanel";
import { NowPanel } from "./panels/NowPanel";
import { OriginPanel } from "./panels/OriginPanel";
import { PairsPanel } from "./panels/PairsPanel";
import { PerpPanel } from "./panels/PerpPanel";
import { PricePanel } from "./panels/PricePanel";
import { QuoteOfPanel } from "./panels/QuoteOfPanel";
import { SupplyPanel } from "./panels/SupplyPanel";
import { TradeSizePanel } from "./panels/TradeSizePanel";
import { TradesPanel } from "./panels/TradesPanel";
import { SpotTokenReport } from "./report/SpotTokenReport";
import { TokenBar } from "./TokenBar";
import { useOnScreen } from "./useOnScreen";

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

/** `PhoneFold` hides the head of the panel right under it; a panel in a box of ours takes the same treatment. */
const IN_FOLD = "[&>section]:bg-transparent [&>section>header>h2]:sr-only [&>section>header]:justify-end [&>section>header]:pt-0";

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

  // The candles are read here: the price chart shows one interval, and the hours feed two more charts. The hours are
  // asked once for the three, and again while one of them is in the window. Nothing is asked in Tables.
  const chartsShown = usePanelShows("chart");
  const [interval, setIntervalChosen] = useState<SpotCandleInterval>("1h");
  const [priceRef, priceOn] = useOnScreen<HTMLDivElement>();
  const [hoursRef, hoursOn] = useOnScreen<HTMLDivElement>();
  const [sizeRef, sizeOn] = useOnScreen<HTMLDivElement>();
  const coin = role === "base" ? (pair?.coin ?? null) : null;
  const hourly = useSpotCandles(index, coin, "1h", (priceOn && interval === "1h") || hoursOn || sizeOn, chartsShown && coin !== null);
  const daily = useSpotCandles(index, coin, "1d", priceOn, chartsShown && coin !== null && interval === "1d");
  const candlesOff = hourly.answer?.candles.reasons.includes(SPOT_TOKEN_CODE.candlesOff) ?? false;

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
  const cell = (key: string, kind: PanelKind, node: ReactNode, size: BoardPanel["size"] = "wide"): BoardPanel => ({ key, kind, size, node });
  /** A row of one panel. */
  const alone = (panel: BoardPanel): BoardRow => ({ panels: [panel] });
  /** A chart of the hours: stretched to its row, folded on a phone, watched for the poll inside its fold (a closed one asks for nothing). */
  const hourChart = (key: string, ref: (node: HTMLDivElement | null) => void, title: string, summary: string, panel: ReactNode) =>
    cell(
      key,
      "chart",
      <PhoneFold title={title} summary={summary}>
        <div ref={ref} className={cn("grid min-w-0 grid-cols-1", phone && IN_FOLD)}>
          {panel}
        </div>
      </PhoneFold>,
      "medium"
    );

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

  const rows: BoardRow[] = [];
  if (head === null) rows.push(alone(cell("head", "figures", line("The token's figures", data.head, true))));
  if (role === "quote" && head) {
    rows.push(alone(cell("quote-only", "figures", <StatusLine title={`Quote of ${formatCount(head.quotePairs)} ${head.quotePairs === 1 ? "pair" : "pairs"}, base of none`}>No price, volume, chart or order book of its own.</StatusLine>)));
  }
  if (role === "none") rows.push(alone(cell("no-pair", "figures", <StatusLine title="In no spot pair">No price, volume, chart or order book.</StatusLine>)));
  if (role === "base") {
    if (pair) rows.push(alone(cell("now", "figures", <NowPanel read={read} pair={pair} />)));
    if (data.pairs.data === null) rows.push(alone(cell("pairs-line", "table", line("The pairs", data.pairs, true))));
    if (pair) rows.push(alone(cell("price", "chart", <PricePanel pair={pair} read={interval === "1h" ? hourly : daily} interval={interval} onInterval={setIntervalChosen} boxRef={priceRef} />)));
    // With the candles switched off, the price panel's line says it for the three.
    if (pair && !candlesOff) {
      rows.push({
        variant: "halves",
        panels: [
          hourChart("hours", hoursRef, "Volume by hour of day", `${pair.base.name} traded, hour by hour`, <HourPanel pair={pair} read={hourly} />),
          hourChart("trade-size", sizeRef, "Average trade size", "Volume over number of trades", <TradeSizePanel pair={pair} read={hourly} />),
        ],
      });
    }
    if (pairs.length > 1) {
      rows.push(
        alone(
          cell(
            "pairs",
            "table",
            <PhoneFold title="Pairs" summary={`${formatCount(pairs.length)} pairs`}>
              <PairsPanel read={read} shown={pair?.coin ?? null} bridged={head?.bridged === true} />
            </PhoneFold>
          )
        )
      );
    }
    if (pair) {
      // One row in both shapes, so that a longer or shorter list never mounts the book again.
      const beside = tradeCount >= TRADES_BESIDE_BOOK;
      const size = beside ? "medium" : "wide";
      const trading = phone ? (
        folded("Recent trades", trades ? `The last ${formatCount(trades.perPair)}` : "Latest trades", null, tradesNode, true)
      ) : data.trades.data === null && !fillsOff ? (
        line("The recent trades", data.trades, true)
      ) : (
        tradesNode
      );
      rows.push({
        variant: beside ? "halves" : "full",
        panels: [cell("book", "table", folded("Order book", pairSuffix(pair.name, "live"), null, bookNode), size), cell("trades", "table", trading, size)],
      });
    }
  }
  if (role === "quote" || (role === "base" && head !== null && head.quotePairs > 0)) {
    const quoted = phone
      ? folded(`Pairs quoted in ${name}`, data.quoteOf.data ? `${formatCount(data.quoteOf.data.pairs)} pairs` : "Pairs", data.quoteOf, <QuoteOfPanel read={read} unit={name} />, true)
      : node(data.quoteOf, `The pairs quoted in ${name}`, <QuoteOfPanel read={read} unit={name} />, true);
    rows.push(alone(cell("quote-of", "table", quoted)));
  }
  const origin = cell("origin", "table", phone ? folded("Origin", "Deploy, deployer, genesis", data.origin, <OriginPanel read={read} split={false} />) : originNode(true));
  if (sideBySide && !phone) {
    const columns = (
      <Columns
        left={
          <>
            {supplyNode}
            {perpNode}
          </>
        }
        right={holdersNode}
      />
    );
    rows.push(alone(cell("columns", "table", columns)), alone(origin));
  } else {
    rows.push(alone(cell("supply", "table", phone ? folded("Supply", circulating, data.supply, <SupplyPanel read={read} unit={name} />) : supplyNode)));
    if (head) rows.push(alone(cell("holders", "table", phone && !noHolders ? folded("Holders", "The largest holders", null, holdersNode, true) : holdersNode)));
    if (role === "base") {
      const perp = phone && hasPerp ? folded("Spot and perpetual", `${data.perp.data?.perp?.coin} perpetual`, data.perp, <PerpPanel read={read} />) : perpNode;
      rows.push(alone(cell("perp", "table", perp)));
    }
    rows.push(alone(origin));
  }

  return <PanelBoard rows={rows} />;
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

/** The page of `/spot/token/:index`, in the views the server read from the address; another number mounts it anew. */
export function SpotTokenPage({ initialView, initialShow }: { initialView: ViewMode; initialShow: PanelView }) {
  const params = useParams<{ index: string }>();
  const raw = params?.index ?? "";
  const index = /^\d{1,6}$/.test(raw) ? Number(raw) : null;
  return (
    <ViewModeProvider initial={initialView} show={initialShow}>
      <SpotTokenBody key={raw} index={index} />
    </ViewModeProvider>
  );
}
