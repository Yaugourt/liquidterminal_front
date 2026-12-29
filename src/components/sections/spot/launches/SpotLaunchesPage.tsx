"use client";

import { useMemo, type ReactNode } from "react";
import { Faq } from "@/components/socle/Faq";
import { useReportReadTime } from "@/components/socle/page-chrome";
import { PERPETUALS_PHOTO } from "@/components/socle/photos/perpetuals";
import { PanelRow, PanelStack } from "@/components/socle/PanelRow";
import { SectionHeader } from "@/components/socle/SectionHeader";
import { ReportOnly, ScreenOnly, ViewModeProvider } from "@/components/socle/ViewMode";
import type { ViewMode } from "@/components/socle/view-mode";
import { formatCount } from "@/lib/formatters/numberFormatting";
import { HL_SECTIONS, rebuiltGroup } from "@/lib/sidebar-config";
import { useSpotLaunches, type Block, type SpotLaunches } from "@/services/spot";
import { MissingLine } from "../../hip4/shared/MissingLine";
import { PhoneFold, useIsPhone } from "../../perpetuals/shared/checkup/PhoneFold";
import { StatusLine } from "../../perpetuals/shared/checkup/StatusLine";
import { useReadState } from "../../perpetuals/shared/read";
import { ReportWaiting } from "../../perpetuals/shared/report-parts";
import { useTopOnViewSwitch } from "../../perpetuals/shared/useTopOnViewSwitch";
import { hypeAmount } from "../shared/labels";
import { newestRead } from "../shared/read-times";
import { launchesFaq } from "./faq";
import { holdsRule } from "./model";
import { AuctionPanel } from "./panels/AuctionPanel";
import { BandsPanel, bandRows, commonBand } from "./panels/BandsPanel";
import { MonthsPanel } from "./panels/MonthsPanel";
import { OutcomesPanel } from "./panels/OutcomesPanel";
import { PaidPanel } from "./panels/PaidPanel";
import { PriceOutcomePanel, priceRows } from "./panels/PriceOutcomePanel";
import { RefusedPanel } from "./panels/RefusedPanel";
import { SalesPanel } from "./panels/SalesPanel";
import { SlotsPanel } from "./panels/SlotsPanel";
import { UnpairedPanel } from "./panels/UnpairedPanel";
import { SpotLaunchesReport } from "./report/SpotLaunchesReport";
import { useSalesList } from "./useSalesList";

const SPOT = HL_SECTIONS.find((section) => section.id === "spot");
const BLOCKS = ["auction", "slots", "paid", "months", "bands", "outcomes", "refused", "unpaired", "sales"] as const;

/** The summary line a phone shows on a collapsed panel (one short line of figures). */
function summaries(data: SpotLaunches | null) {
  const paid = data?.paid.data?.windows.find((window) => window.window === "hype");
  const months = data?.months.data?.hype;
  const bands = data?.bands.data;
  const common = bands ? commonBand(bandRows(bands.hype.bands, "HYPE")) : null;
  const sold = data?.outcomes.data?.windows.find((window) => window.window === "30d");
  const refused = data?.refused.data;
  const unpaired = data?.unpaired.data;
  const sales = data?.sales.data;
  const floorRow = data ? priceRows(data, "HYPE")[0] : undefined;
  return {
    price: floorRow && floorRow.tokens > 0 ? `At the floor: ${formatCount(floorRow.trading)} of ${formatCount(floorRow.tokens)} traded in 24h` : "Does a higher price trade more",
    paid: paid && paid.medianPaid !== null ? `Median ${hypeAmount(paid.medianPaid)} HYPE` : "What each sale paid",
    months: months ? `${formatCount(months.reduce((sum, month) => sum + month.noSale, 0))} slots with no sale` : "Sales and empty slots by month",
    bands: common ? `Most common: ${common.name.toLowerCase()}` : "Sales by price band",
    outcomes: sold && sold.tokens > 0 ? `${formatCount(sold.trading + sold.noTrade)} of ${formatCount(sold.tokens)} sold in 30 days have a pair` : "What became of the tokens",
    refused: refused ? `${formatCount(refused.refused)} of ${formatCount(refused.attempts)} attempts` : "Why a purchase fails",
    unpaired: unpaired ? `${formatCount(unpaired.withoutPair)} with no pair` : "The latest tokens sold",
    sales: sales ? `${formatCount(sales.rows.length)} sales` : "Every past sale",
  };
}

/**
 * The Launches tab of Spot. One read (`/spot/launches`, every 60 s while mounted, what says the same kept as it was)
 * feeds every panel, the list and the Report, so no switch, sort, search or Screen / Report toggle reads again. A block
 * the back could not read is one line, never an empty box, and a failure of the whole read is one line with a Retry. On
 * a phone the auction and the slots come first and the other panels are folded.
 */
function SpotLaunchesBody() {
  useTopOnViewSwitch();
  const phone = useIsPhone();
  const hook = useSpotLaunches();
  const read = useReadState(hook);
  const data = read.data;
  const summary = summaries(data);
  // The page holds the choices of the list, so folding it on a phone keeps them.
  const list = useSalesList();
  const auction = data?.auction.data ?? null;
  const ruleHolds = auction ? holdsRule(auction) : true;
  const faq = useMemo(() => launchesFaq(ruleHolds), [ruleHolds]);

  useReportReadTime(data ? newestRead(data, BLOCKS) : null);
  const section = SPOT ? rebuiltGroup(SPOT) : undefined;
  if (!section) return null;

  const retry = read.refetch;
  const lineOf = (block: Block<unknown> | undefined) => data !== null && block !== undefined && block.data === null;
  const failed = data === null && read.hasError && !read.isLoading;

  /** A panel, or the line that stands for it when its block is not read. */
  const part = (name: string, block: Block<unknown> | undefined, panel: ReactNode, plural = false) => {
    const line = lineOf(block);
    if (!line) return { line, node: panel };
    // A slot that no longer lasts what the rule says is not a read that failed: asking again changes nothing.
    const changed = block?.reasons.includes("SPOT_SLOT_RULE_CHANGED") ?? false;
    return {
      line,
      node: changed ? (
        <StatusLine title={`${name} ${plural ? "are" : "is"} not computed`}>The open slot does not last what the rule of the slots speaks of.</StatusLine>
      ) : (
        <MissingLine name={name} plural={plural} block={block} onRetry={retry} />
      ),
    };
  };
  const parts = {
    auction: part("The deploy auction", data?.auction, <AuctionPanel read={read} />),
    slots: part("The past slots", data?.slots, <SlotsPanel read={read} />, true),
    paid: part("The prices paid", data?.paid, <PaidPanel read={read} />, true),
    months: part("The sales per month", data?.months, <MonthsPanel read={read} />, true),
    bands: part("The price bands", data?.bands, <BandsPanel read={read} />, true),
    outcomes: part("What became of the tokens", data?.outcomes, <OutcomesPanel read={read} />),
    refused: part("The refused purchases", data?.refused, <RefusedPanel read={read} />, true),
    unpaired: part("The tokens sold with no pair", data?.unpaired, <UnpairedPanel read={read} />, true),
    sales: part("The list of sales", data?.sales, <SalesPanel read={read} list={list} />),
    // The panel needs the sales and the bounds of the bands: the line is that of the one missing.
    price: part("Trading by price paid", data?.sales.data ? data.bands : data?.sales, <PriceOutcomePanel read={read} />),
  };

  type Part = (typeof parts)[keyof typeof parts];
  /**
   * A panel alone on its row, or folded on a phone under its summary. The fold holds the panel itself, not a row around
   * it, so that it can hide the panel's own title. A line already spans the page, so it is left as it is.
   */
  const alone = ({ line, node }: Part, title?: string, summaryText?: string) => {
    if (line) return node;
    return phone && title !== undefined && summaryText !== undefined ? (
      <PhoneFold title={title} summary={summaryText}>
        {node}
      </PhoneFold>
    ) : (
      <PanelRow variant="full">{node}</PanelRow>
    );
  };
  /** Two panels side by side; one under the other on a phone, or when one of them is a line. */
  const pair = (left: Part, right: Part, titles: readonly [string, string], texts: readonly [string, string]) =>
    phone || left.line || right.line ? (
      <>
        {alone(left, titles[0], texts[0])}
        {alone(right, titles[1], texts[1])}
      </>
    ) : (
      <PanelRow variant="halves">
        {left.node}
        {right.node}
      </PanelRow>
    );

  return (
    <>
      <SectionHeader section={section} title="Spot" photo={PERPETUALS_PHOTO} activeHref="/spot/launches" />
      <ScreenOnly>
        <PanelStack>
          {failed ? (
            <StatusLine title="Spot launches could not be read" action={{ label: "Retry", onClick: retry }}>
              The figures did not come back. They are asked again by themselves.
            </StatusLine>
          ) : (
            <>
              {alone(parts.auction)}
              {alone(parts.slots)}
              {alone(parts.paid, "Price paid", summary.paid)}
              {pair(parts.months, parts.bands, ["Sales per month", "Price paid by band"], [summary.months, summary.bands])}
              {pair(parts.outcomes, parts.refused, ["After the sale", "Refused purchases"], [summary.outcomes, summary.refused])}
              {alone(parts.price, "Trading by price paid", summary.price)}
              {alone(parts.unpaired, "Sold, no pair yet", summary.unpaired)}
              {alone(parts.sales, "Sales", summary.sales)}
            </>
          )}
          <Faq items={faq} />
        </PanelStack>
      </ScreenOnly>
      <ReportOnly>
        <PanelStack>{data ? <SpotLaunchesReport data={data} onRetry={retry} /> : <ReportWaiting failed={read.hasError && !read.isLoading} onRetry={retry} loadingText="Reading the figures" />}</PanelStack>
      </ReportOnly>
    </>
  );
}

/** The page of `/spot/launches`, in a view mode the server read from the address. */
export function SpotLaunchesPage({ initialView }: { initialView: ViewMode }) {
  return (
    <ViewModeProvider initial={initialView}>
      <SpotLaunchesBody />
    </ViewModeProvider>
  );
}
