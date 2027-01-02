"use client";

import { useCallback, useMemo, useState, type ReactNode } from "react";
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
import { useMinWidth } from "@/components/socle/useMinWidth";
import { formatCount } from "@/lib/formatters/numberFormatting";
import { HL_SECTIONS, rebuiltGroup } from "@/lib/sidebar-config";
import { useSpotOrderFlow, type Block, type SpotOrderFlow } from "@/services/spot";
import { MissingLine } from "../../hip4/shared/MissingLine";
import { PhoneFold } from "../../perpetuals/shared/checkup/PhoneFold";
import { StatusLine } from "../../perpetuals/shared/checkup/StatusLine";
import { useReadState } from "../../perpetuals/shared/read";
import { ReportWaiting } from "../../perpetuals/shared/report-parts";
import { useTopOnViewSwitch } from "../../perpetuals/shared/useTopOnViewSwitch";
import { volumeText } from "../shared/labels";
import { newestRead } from "../shared/read-times";
import { sizeByLength } from "./charts-model";
import { ORDER_FLOW_FAQ } from "./faq";
import { windowWords } from "./model";
import { floorText, LargePanel, noLargeText } from "./panels/LargePanel";
import { FIRST_LATEST, LatestPanel, type LatestSelection } from "./panels/LatestPanel";
import { NowPanel } from "./panels/NowPanel";
import { OrdersPanel } from "./panels/OrdersPanel";
import { PairsPanel } from "./panels/PairsPanel";
import { RunOffPanel } from "./panels/RunOffPanel";
import { SizePanel } from "./panels/SizePanel";
import { StatusPanel } from "./panels/StatusPanel";
import { WalletsPanel } from "./panels/WalletsPanel";
import type { SpotFlowRead } from "./read";
import { SpotOrderFlowReport } from "./report/SpotOrderFlowReport";
import { useOrderList } from "./useOrderList";

const SPOT = HL_SECTIONS.find((section) => section.id === "spot");
const BLOCKS = ["summary", "pairs", "statuses", "orders", "large", "latest"] as const;
/** Under this many pairs with a running order, the panel by pair is too short to stand beside the statuses. */
const PAIRS_BESIDE = 12;
/** The smallest size class, the one the large trades open on. */
const FIRST_FLOOR = 10_000;

/** The summary line a phone shows on a collapsed panel (one short line of figures). */
function summaries(data: SpotOrderFlow | null) {
  const pairs = data?.pairs.data?.rows;
  const statuses = data?.statuses.data;
  const orders = data?.orders.data;
  const large = data?.large.data;
  const class0 = large?.classes[0];
  const latest = data?.latest.data;
  const left = data?.summary.data?.leftUsd;
  return {
    pairs: pairs ? `${formatCount(pairs.length)} ${pairs.length === 1 ? "pair" : "pairs"} with a running order` : "What is left on each pair",
    statuses: statuses ? `${formatCount(statuses.total.orders)} started in ${windowWords(statuses.window)}` : "What became of the orders",
    orders: orders ? `${formatCount(orders.rows.length)} running at the read` : "Every running order",
    runoff: left ? `About ${volumeText(left.buy)} left to buy, ${volumeText(left.sell)} to sell` : "What is left to buy and sell, by end time",
    sizes: orders ? `${formatCount(sizeByLength(orders.rows).drawn)} running orders, size against length` : "Size against length",
    wallets: orders ? `The wallets with the most left, of ${formatCount(new Set(orders.rows.map((row) => row.wallet)).size)}` : "Who holds what is left",
    large: large && class0 ? (class0.trades > 0 ? `${formatCount(class0.trades)} of ${floorText(class0.floorUsd)} or more, ${volumeText(class0.volumeUsd)}` : noLargeText(large, class0.floorUsd)) : "Fills of $10,000 and more",
    latest: latest ? `The ${formatCount(latest.pairs.length)} busiest pairs` : "The latest trades",
  };
}

/** The line that stands for every panel of the TWAP orders, or of the trades, when none of them is read. */
function groupLine(what: "orders" | "trades", blocks: ReadonlyArray<Block<unknown>>, onRetry: () => void): ReactNode | null {
  if (blocks.some((block) => block.data !== null)) return null;
  const reasons = new Set(blocks.flatMap((block) => block.reasons));
  const off = reasons.has(what === "orders" ? "SPOT_TWAP_OFF" : "SPOT_FILLS_OFF");
  const waiting = reasons.has("SPOT_TWAP_NO_COPY") || reasons.has("SPOT_TWAP_STALE") || reasons.has("SPOT_FILLS_NO_COPY");
  const name = what === "orders" ? "TWAP orders" : "Trades";
  if (off) return <StatusLine title={`${name} are switched off`}>{what === "orders" ? "No TWAP order is shown." : "No trade is shown."}</StatusLine>;
  return (
    <StatusLine title={`${name} are not read yet`} action={waiting ? undefined : { label: "Retry", onClick: onRetry }}>
      {waiting ? "The service has nothing to show yet. It is read again by itself." : "They did not come back."}
    </StatusLine>
  );
}

/**
 * The Order flow tab of Spot. One read (`/spot/order-flow`, every 10 s while mounted, what says the same kept as it was)
 * feeds every panel, the list and the Report, so no switch, sort, search or Screen / Report toggle reads again. What is
 * left of a running order is run down by the page. A block the back could not read is one line, never an empty box, and a
 * failure of the whole read is one line with a Retry. On a phone the ribbon comes first and the other panels are folded.
 * The rows are declared to the board, which lays them out again in Charts and Tables.
 */
function SpotOrderFlowBody() {
  useTopOnViewSwitch();
  const view = usePanelView();
  // Under this width the two tables by pair and by status stack: side by side their columns would have to give way.
  const wide = useMinWidth(1181);
  const hook = useSpotOrderFlow();
  const state = useReadState(hook);
  const { clockOffsetMs } = hook;
  // One object while nothing changed, so a panel is not drawn again for nothing.
  const read: SpotFlowRead = useMemo(() => ({ ...state, clockOffsetMs }), [state, clockOffsetMs]);
  const data = state.data;
  const summary = summaries(data);
  // The page holds the choices, so folding a panel on a phone keeps them.
  const list = useOrderList();
  const [floor, setFloor] = useState(FIRST_FLOOR);
  const [latest, setLatest] = useState<LatestSelection>(FIRST_LATEST);
  const selectLatest = useCallback((patch: Partial<LatestSelection>) => setLatest((current) => ({ ...current, ...patch })), []);

  useReportReadTime(data ? newestRead(data, BLOCKS) : null);
  const section = SPOT ? rebuiltGroup(SPOT) : undefined;
  if (!section) return null;

  const retry = state.refetch;
  const failed = data === null && state.hasError && !state.isLoading;
  const lineOf = (block: Block<unknown> | undefined) => data !== null && block !== undefined && block.data === null;
  const pairRows = data?.pairs.data?.rows.length ?? 0;
  const beside = pairRows >= PAIRS_BESIDE && (data?.statuses.data?.total.orders ?? 0) > 0;
  const orderLine = data ? groupLine("orders", [data.summary, data.pairs, data.statuses, data.orders], retry) : null;
  const tradeLine = data ? groupLine("trades", [data.large, data.latest], retry) : null;

  /** A panel, or the line that stands for it when its block is not read. */
  const part = (name: string, block: Block<unknown> | undefined, panel: ReactNode, plural = false) =>
    lineOf(block) ? { line: true, node: <MissingLine name={name} plural={plural} block={block} onRetry={retry} /> } : { line: false, node: panel };
  const parts = {
    // The ribbon is added from the running orders: it is there while either of the two is.
    now: part("The running orders", data && data.orders.data ? undefined : data?.summary, <NowPanel read={read} />, true),
    pairs: part("The orders by pair", data?.pairs, <PairsPanel read={read} />, true),
    statuses: part("The orders by status", data?.statuses, <StatusPanel read={read} rows={beside ? Math.max(4, pairRows - 8) : 8} />, true),
    orders: part("The list of running orders", data?.orders, <OrdersPanel read={read} list={list} />),
    large: part("The large trades", data?.large, <LargePanel read={read} floor={floor} onFloor={setFloor} />, true),
    latest: part("The latest trades", data?.latest, <LatestPanel read={read} selection={latest} onSelect={selectLatest} />, true),
  };

  type Part = (typeof parts)[keyof typeof parts];
  /** A panel of the board: folded on a phone under its summary. A line stands for the panel, in the same views. */
  const panel = (key: string, kind: PanelKind, { line: isLine, node }: Part, title: string, summaryText: string, size?: BoardPanel["size"]): BoardPanel => ({
    key,
    kind,
    size,
    node: isLine ? (
      node
    ) : (
      <PhoneFold title={title} summary={summaryText}>
        {node}
      </PhoneFold>
    ),
  });
  /**
   * The charts are drawn from the list of running orders. Without it, the line of the list says it in All and in Tables;
   * in Charts, where the list is not, each chart leaves its own line.
   */
  const fromOrders = (chart: BoardPanel, words: string): BoardPanel[] =>
    !parts.orders.line ? [chart] : view === "charts" ? [{ ...chart, node: <MissingLine name={words} block={data?.orders} onRetry={retry} /> }] : [];

  // Side by side only when both have rows to fill.
  const paired = beside && !parts.pairs.line && !parts.statuses.line;
  const listSize = paired && wide ? "medium" : "wide";
  const pairsPanel = panel("pairs", "table", parts.pairs, "TWAP orders by pair", summary.pairs, listSize);
  const statusesPanel = panel("statuses", "table", parts.statuses, "TWAP orders by status", summary.statuses, listSize);
  const charts: BoardPanel[] = [
    ...fromOrders(panel("runoff", "chart", { line: false, node: <RunOffPanel read={read} /> }, "TWAP run-off", summary.runoff), "The TWAP run-off"),
    ...fromOrders(panel("sizes", "chart", { line: false, node: <SizePanel read={read} /> }, "Order size by length", summary.sizes), "The size by length"),
  ];

  const wallets = fromOrders(panel("wallets", "chart", { line: false, node: <WalletsPanel read={read} /> }, "TWAP left by wallet", summary.wallets), "The wallets of the running orders");
  const orderRows: BoardRow[] = orderLine
    ? [{ panels: [{ key: "twaps", kind: "figures", node: orderLine }] }]
    : [
        // Never folded: the figures come first on a phone too.
        { panels: [{ key: "now", kind: "figures", node: parts.now.node }] },
        ...(paired && wide ? [{ variant: "halves" as const, panels: [pairsPanel, statusesPanel] }] : [{ panels: [pairsPanel] }, { panels: [statusesPanel] }]),
        { variant: charts.length > 1 ? "halves" : "full", panels: charts },
        { panels: wallets },
        { panels: [panel("orders", "table", parts.orders, "Running TWAP orders", summary.orders)] },
      ];
  const tradeRows: BoardRow[] = tradeLine
    ? [{ panels: [{ key: "trades", kind: "table", node: tradeLine }] }]
    : [{ panels: [panel("large", "table", parts.large, "Large trades", summary.large)] }, { panels: [panel("latest", "table", parts.latest, "Latest trades", summary.latest)] }];

  return (
    <>
      <SectionHeader section={section} title="Spot" photo={PERPETUALS_PHOTO} activeHref="/spot/order-flow" />
      <ScreenOnly>
        <PanelStack>
          {failed ? (
            <StatusLine title="Spot order flow could not be read" action={{ label: "Retry", onClick: retry }}>
              The figures did not come back. They are asked again by themselves.
            </StatusLine>
          ) : (
            <PanelBoard rows={[...orderRows, ...tradeRows]} />
          )}
          <Faq items={ORDER_FLOW_FAQ} />
        </PanelStack>
      </ScreenOnly>
      <ReportOnly>
        <PanelStack>{data ? <SpotOrderFlowReport read={read} onRetry={retry} /> : <ReportWaiting failed={state.hasError && !state.isLoading} onRetry={retry} loadingText="Reading the figures" />}</PanelStack>
      </ReportOnly>
    </>
  );
}

/** The page of `/spot/order-flow`, in the views the server read from the address. */
export function SpotOrderFlowPage({ initialView, initialShow }: { initialView: ViewMode; initialShow: PanelView }) {
  return (
    <ViewModeProvider initial={initialView} show={initialShow}>
      <SpotOrderFlowBody />
    </ViewModeProvider>
  );
}
