"use client";

import { useCallback, useState } from "react";
import { Faq } from "@/components/socle/Faq";
import { useReportReadTime } from "@/components/socle/page-chrome";
import { PERPETUALS_PHOTO } from "@/components/socle/photos/perpetuals";
import { PanelRow, PanelStack } from "@/components/socle/PanelRow";
import { SectionHeader } from "@/components/socle/SectionHeader";
import { ReportOnly, ScreenOnly, ViewModeProvider } from "@/components/socle/ViewMode";
import type { ViewMode } from "@/components/socle/view-mode";
import { HL_SECTIONS, rebuiltGroup } from "@/lib/sidebar-config";
import { usePerpsOrderFlow, type PerpsOrderFlow } from "@/services/perps";
import { useMatchedReadState, useReadState } from "../shared/read";
import { ReportWaiting } from "../shared/report-parts";
import { useTopOnViewSwitch } from "../shared/useTopOnViewSwitch";
import { ORDER_FLOW_FAQ } from "./faq";
import { DEFAULT_FLOOR, DEFAULT_WINDOW, oldestRead } from "./model";
import { ClosedPanel } from "./panels/ClosedPanel";
import { LargeMarketsPanel } from "./panels/LargeMarketsPanel";
import { LargePanel, type LargeSelection } from "./panels/LargePanel";
import { PnlMarketsPanel } from "./panels/PnlMarketsPanel";
import { PnlPanel } from "./panels/PnlPanel";
import { PressurePanel } from "./panels/PressurePanel";
import { RibbonPanel } from "./panels/RibbonPanel";
import { RunningPanel } from "./panels/RunningPanel";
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
  const [selection, setSelection] = useState<LargeSelection>(DEFAULT_SELECTION);
  const select = useCallback((change: Partial<LargeSelection>) => setSelection((current) => ({ ...current, ...change })), []);
  const hook = usePerpsOrderFlow(selection.window);
  // The live panels keep the latest answer while the other window loads; the large trades wait for their own window.
  const live: OrderFlowRead = useReadState(hook);
  const large: OrderFlowRead = useMatchedReadState(hook, (answer: PerpsOrderFlow) => answer.window === selection.window);

  const answer = live.data;
  // The top bar says how old the page is: its oldest figure.
  useReportReadTime(answer ? oldestRead(answer) : null);
  const section = PERPETUALS ? rebuiltGroup(PERPETUALS) : undefined;
  if (!section) return null;

  return (
    <>
      <SectionHeader section={section} title="Perpetuals" photo={PERPETUALS_PHOTO} activeHref="/perpetuals/order-flow" />
      <ScreenOnly>
        <PanelStack>
          <PanelRow variant="full">
            <RibbonPanel read={live} />
          </PanelRow>
          <PanelRow variant="halves">
            <PressurePanel read={live} />
            <TwapPanel read={live} />
          </PanelRow>
          <PanelRow variant="full">
            <RunningPanel read={live} />
          </PanelRow>
          <PanelRow variant="full">
            <LargePanel read={large} selection={selection} onSelect={select} />
          </PanelRow>
          <PanelRow variant="full">
            <LargeMarketsPanel read={large} selection={selection} />
          </PanelRow>
          <PanelRow variant="full">
            <ClosedPanel read={live} />
          </PanelRow>
          <PanelRow variant="full">
            <PnlPanel read={live} />
          </PanelRow>
          <PanelRow variant="full">
            <PnlMarketsPanel read={live} />
          </PanelRow>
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
export function PerpetualsOrderFlowPage({ initialView }: { initialView: ViewMode }) {
  return (
    <ViewModeProvider initial={initialView}>
      <OrderFlowBody />
    </ViewModeProvider>
  );
}
