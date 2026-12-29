"use client";

import { useCallback, useState } from "react";
import { Faq } from "@/components/socle/Faq";
import { useReportReadTime } from "@/components/socle/page-chrome";
import { PERPETUALS_PHOTO } from "@/components/socle/photos/perpetuals";
import { PanelBoard, type BoardRow } from "@/components/socle/PanelBoard";
import { PanelStack } from "@/components/socle/PanelRow";
import { usePanelView } from "@/components/socle/PanelView";
import type { PanelView } from "@/components/socle/panel-view";
import { PhoneFold } from "../shared/checkup/PhoneFold";
import { SectionHeader } from "@/components/socle/SectionHeader";
import { ReportOnly, ScreenOnly, ViewModeProvider } from "@/components/socle/ViewMode";
import type { ViewMode } from "@/components/socle/view-mode";
import { HL_SECTIONS, rebuiltGroup } from "@/lib/sidebar-config";
import { usePerpsOrderFlow, type PerpsOrderFlow } from "@/services/perps";
import { useMatchedReadState, useReadState } from "../shared/read";
import { ReportWaiting } from "../shared/report-parts";
import { useTopOnViewSwitch } from "../shared/useTopOnViewSwitch";
import { largeTakers, MIN_TAKER_MARKETS } from "./charts-model";
import { ORDER_FLOW_FAQ } from "./faq";
import { DEFAULT_FLOOR, DEFAULT_WINDOW, fillClass, newestRead, pnlIsOff } from "./model";
import { ClosedPanel } from "./panels/ClosedPanel";
import { LargeMarketsPanel } from "./panels/LargeMarketsPanel";
import { LargePanel, type LargeSelection } from "./panels/LargePanel";
import { LargeTakersPanel } from "./panels/LargeTakersPanel";
import { PnlMarketsPanel } from "./panels/PnlMarketsPanel";
import { PnlPanel } from "./panels/PnlPanel";
import { PressurePanel } from "./panels/PressurePanel";
import { RibbonPanel } from "./panels/RibbonPanel";
import { RunningPanel } from "./panels/RunningPanel";
import { TwapEndsPanel } from "./panels/TwapEndsPanel";
import { TwapPanel } from "./panels/TwapPanel";
import { OrderFlowReport } from "./report/OrderFlowReport";
import type { OrderFlowRead } from "./useOrderFlowPanel";

const PERPETUALS = HL_SECTIONS.find((section) => section.id === "perpetuals");

const DEFAULT_SELECTION: LargeSelection = { window: DEFAULT_WINDOW, floor: DEFAULT_FLOOR };

/**
 * The Order flow tab of the Perpetuals section. One read (`/perps/order-flow`) feeds every panel and the Report, so
 * switching view never reads again, and it is asked for again every 15 seconds. Only the large trades depend on the
 * window the visitor chose: while the other window loads, the other panels keep the latest answer and the large trades
 * wait for their own, so a figure of one window is never shown under the label of the other. Each block of the answer
 * has its own state, so one that fails leaves the rest of the page complete.
 */
function OrderFlowBody() {
  useTopOnViewSwitch();
  const view = usePanelView();
  const [selection, setSelection] = useState<LargeSelection>(DEFAULT_SELECTION);
  const select = useCallback((change: Partial<LargeSelection>) => setSelection((current) => ({ ...current, ...change })), []);
  const hook = usePerpsOrderFlow(selection.window);
  // The live panels keep the latest answer while the other window loads; the large trades wait for their own window.
  const live: OrderFlowRead = useReadState(hook);
  const large: OrderFlowRead = useMatchedReadState(hook, (answer: PerpsOrderFlow) => answer.window === selection.window);

  const answer = live.data;
  // The top bar says how old the page is: its oldest figure.
  useReportReadTime(answer ? newestRead(answer) : null);
  const section = PERPETUALS ? rebuiltGroup(PERPETUALS) : undefined;
  if (!section) return null;

  const pnlOff = live.data !== null && live.data.pnl.status === "unavailable" && pnlIsOff(live.data.pnl.reasons);
  // In All the mirror of takers only stands under its table when it has enough markets to say more than it. In Charts it
  // is always there: it holds the size and window switches, or a reader could never reach a size that has enough.
  const chartsOnly = view === "charts";
  const fills = live.data?.fills.data ?? null;
  const takerClass = fills ? fillClass(fills, selection.floor) : null;
  const takers = chartsOnly || (takerClass !== null && largeTakers(takerClass).rows.length >= MIN_TAKER_MARKETS);

  const rows: BoardRow[] = [
    { variant: "full", panels: [{ key: "ribbon", kind: "figures", node: <RibbonPanel read={live} /> }] },
    {
      variant: "halves",
      align: "start",
      panels: [
        { key: "pressure", kind: "table", node: <PhoneFold title="Pressure by market" summary="What TWAP orders bought and sold, by market"><PressurePanel read={live} /></PhoneFold> },
        { key: "twap", kind: "table", size: "medium", node: <PhoneFold title="TWAP orders" summary="TWAP orders started today, by status"><TwapPanel read={live} /></PhoneFold> },
      ],
    },
    { variant: "full", panels: [{ key: "running", kind: "table", node: <PhoneFold title="Running TWAPs" summary="Running TWAP orders with the most left"><RunningPanel read={live} /></PhoneFold> }] },
    { variant: "full", panels: [{ key: "ends", kind: "chart", size: "wide", node: <PhoneFold title="TWAP money still to come" summary="What is left to buy and sell, by when orders end"><TwapEndsPanel read={live} /></PhoneFold> }] },
    { variant: "full", panels: [{ key: "large", kind: "table", node: <PhoneFold title="Large trades" summary="The most recent large trades"><LargePanel read={large} selection={selection} onSelect={select} /></PhoneFold> }] },
    { variant: "full", panels: [{ key: "large-markets", kind: "table", node: <PhoneFold title="Large trades by market" summary="Large trades, market by market"><LargeMarketsPanel read={large} selection={selection} /></PhoneFold> }] },
    {
      variant: "full",
      panels: takers
        ? [{ key: "takers", kind: "chart", size: "wide", node: <PhoneFold title="Large takers by market" summary="Takers' buys against sells, market by market"><LargeTakersPanel read={large} selection={selection} onSelect={chartsOnly ? select : undefined} /></PhoneFold> }]
        : [],
    },
    { variant: "full", panels: [{ key: "closed", kind: "table", size: "medium", node: <PhoneFold title="Closed trades" summary="Round trips traders closed, and their result"><ClosedPanel read={live} /></PhoneFold> }] },
    // While the daily result is switched off at the back, its two panels are not shown at all.
    { variant: "full", panels: pnlOff ? [] : [{ key: "pnl", kind: "chart", size: "wide", node: <PhoneFold title="Realized result" summary="Result by day over 10 days"><PnlPanel read={live} /></PhoneFold> }] },
    { variant: "full", panels: pnlOff ? [] : [{ key: "pnl-markets", kind: "table", size: "medium", node: <PhoneFold title="By market" summary="Result by market over 10 days"><PnlMarketsPanel read={live} /></PhoneFold> }] },
  ];

  return (
    <>
      <SectionHeader section={section} title="Perpetuals" photo={PERPETUALS_PHOTO} activeHref="/perpetuals/order-flow" />
      <ScreenOnly>
        <PanelStack>
          <PanelBoard rows={rows} />
          <Faq items={ORDER_FLOW_FAQ} />
        </PanelStack>
      </ScreenOnly>
      <ReportOnly>
        <PanelStack>
          {answer ? <OrderFlowReport data={answer} onRetry={live.refetch} /> : <ReportWaiting failed={live.hasError && !live.isLoading} onRetry={live.refetch} loadingText="Reading the figures" />}
        </PanelStack>
      </ReportOnly>
    </>
  );
}

/** The page of `/perpetuals/order-flow`: the Order flow tab, in a view mode the server read from the address. */
export function PerpetualsOrderFlowPage({ initialView, initialShow }: { initialView: ViewMode; initialShow: PanelView }) {
  return (
    <ViewModeProvider initial={initialView} show={initialShow}>
      <OrderFlowBody />
    </ViewModeProvider>
  );
}
