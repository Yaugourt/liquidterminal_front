"use client";

import { useMemo, type ReactNode } from "react";
import { Faq } from "@/components/socle/Faq";
import { useReportReadTime } from "@/components/socle/page-chrome";
import { PERPETUALS_PHOTO } from "@/components/socle/photos/perpetuals";
import { PanelBoard, type BoardPanel, type BoardRow } from "@/components/socle/PanelBoard";
import { usePanelView } from "@/components/socle/PanelView";
import type { PanelKind, PanelView } from "@/components/socle/panel-view";
import { PanelStack } from "@/components/socle/PanelRow";
import { SectionHeader } from "@/components/socle/SectionHeader";
import { ReportOnly, ScreenOnly, ViewModeProvider } from "@/components/socle/ViewMode";
import type { ViewMode } from "@/components/socle/view-mode";
import { formatCount } from "@/lib/formatters/numberFormatting";
import { HL_SECTIONS, rebuiltGroup } from "@/lib/sidebar-config";
import { useSpotLaunches, type Block, type SpotLaunches } from "@/services/spot";
import { MissingLine } from "../../hip4/shared/MissingLine";
import { PhoneFold } from "../../perpetuals/shared/checkup/PhoneFold";
import { StatusLine } from "../../perpetuals/shared/checkup/StatusLine";
import { useReadState } from "../../perpetuals/shared/read";
import { ReportWaiting } from "../../perpetuals/shared/report-parts";
import { useTopOnViewSwitch } from "../../perpetuals/shared/useTopOnViewSwitch";
import { hypeAmount } from "../shared/labels";
import { newestRead } from "../shared/read-times";
import { hypePaidByMonth, slotTimes } from "./charts-model";
import { launchesFaq } from "./faq";
import { holdsRule, monthText } from "./model";
import { AuctionPanel } from "./panels/AuctionPanel";
import { BandsPanel, bandRows, commonBand } from "./panels/BandsPanel";
import { MonthsPanel } from "./panels/MonthsPanel";
import { OutcomesPanel } from "./panels/OutcomesPanel";
import { PaidMonthsPanel } from "./panels/PaidMonthsPanel";
import { PaidPanel } from "./panels/PaidPanel";
import { PriceOutcomePanel, priceRows } from "./panels/PriceOutcomePanel";
import { RefusedPanel } from "./panels/RefusedPanel";
import { SalesPanel } from "./panels/SalesPanel";
import { SlotsPanel } from "./panels/SlotsPanel";
import { SlotTimePanel } from "./panels/SlotTimePanel";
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
  const paidMonths = sales && data ? hypePaidByMonth(sales.rows, sales.splitAt, data.sales.readAt ?? data.asOf) : [];
  const newest = paidMonths[paidMonths.length - 1];
  const falling = sales ? slotTimes(sales.rows, data?.slots.data?.floorHype ?? data?.paid.data?.floorHype ?? null).falling.median : null;
  return {
    paidMonths: newest ? `${hypeAmount(newest.paid)} HYPE in ${monthText(newest.month)}${newest.partial ? " so far" : ""}` : "HYPE paid, month by month",
    slotTime: falling !== null ? `Median ${falling.toFixed(1)}h while the price falls` : "Hours from the slot start to the sale",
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
 * a phone the auction and the slots come first and the other panels are folded. The rows are declared to the board,
 * which lays them out again in Charts and Tables.
 */
function SpotLaunchesBody() {
  useTopOnViewSwitch();
  const view = usePanelView();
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
  /** A panel of the board: folded on a phone under its summary when it has one; a line is left as it is. */
  const panel = (key: string, kind: PanelKind, { line, node }: Part, title?: string, summaryText?: string, size?: BoardPanel["size"]): BoardPanel => ({
    key,
    kind,
    size,
    node:
      !line && title !== undefined && summaryText !== undefined ? (
        <PhoneFold title={title} summary={summaryText}>
          {node}
        </PhoneFold>
      ) : (
        node
      ),
  });
  const alone = (one: BoardPanel): BoardRow => ({ panels: [one] });
  /** Two panels side by side; one under the other when one of them is a line. */
  const beside = (left: BoardPanel, right: BoardPanel, isLine: boolean): BoardRow[] => (isLine ? [alone(left), alone(right)] : [{ variant: "halves", panels: [left, right] }]);
  // The two charts drawn from the list of sales. Without it the list's own line says so in All; in Charts, where the
  // list is not, they leave one line.
  const fromSales: BoardPanel[] = !parts.sales.line
    ? [
        panel("paid-months", "chart", { line: false, node: <PaidMonthsPanel read={read} /> }, "HYPE paid per month", summary.paidMonths),
        panel("slot-time", "chart", { line: false, node: <SlotTimePanel read={read} /> }, "Time into the slot", summary.slotTime),
      ]
    : view === "charts"
      ? [{ key: "from-sales", kind: "chart", size: "wide", node: part("The charts of the sales", data?.sales, null, true).node }]
      : [];

  const rows: BoardRow[] = [
    alone(panel("auction", "figures", parts.auction)),
    alone(panel("slots", "chart", parts.slots)),
    alone(panel("paid", "chart", parts.paid, "Price paid", summary.paid)),
    { variant: fromSales.length > 1 ? "halves" : "full", panels: fromSales },
    ...beside(
      panel("months", "chart", parts.months, "Sales per month", summary.months),
      panel("bands", "table", parts.bands, "Price paid by band", summary.bands),
      parts.months.line || parts.bands.line
    ),
    ...beside(
      panel("outcomes", "table", parts.outcomes, "After the sale", summary.outcomes, "medium"),
      panel("refused", "table", parts.refused, "Refused purchases", summary.refused, "medium"),
      parts.outcomes.line || parts.refused.line
    ),
    alone(panel("price", "table", parts.price, "Trading by price paid", summary.price)),
    alone(panel("unpaired", "table", parts.unpaired, "Sold, no pair yet", summary.unpaired)),
    alone(panel("sales", "table", parts.sales, "Sales", summary.sales)),
  ];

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
            <PanelBoard rows={rows} />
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

/** The page of `/spot/launches`, in the views the server read from the address. */
export function SpotLaunchesPage({ initialView, initialShow }: { initialView: ViewMode; initialShow: PanelView }) {
  return (
    <ViewModeProvider initial={initialView} show={initialShow}>
      <SpotLaunchesBody />
    </ViewModeProvider>
  );
}
