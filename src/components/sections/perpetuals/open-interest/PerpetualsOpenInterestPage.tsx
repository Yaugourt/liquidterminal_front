"use client";

import { useCallback, useState } from "react";
import { Faq } from "@/components/socle/Faq";
import { useReportReadTime } from "@/components/socle/page-chrome";
import { PERPETUALS_PHOTO } from "@/components/socle/photos/perpetuals";
import { PanelRow, PanelStack } from "@/components/socle/PanelRow";
import { PhoneFold } from "../shared/checkup/PhoneFold";
import { SectionHeader } from "@/components/socle/SectionHeader";
import { ReportOnly, ScreenOnly, ViewModeProvider } from "@/components/socle/ViewMode";
import type { ViewMode } from "@/components/socle/view-mode";
import { HL_SECTIONS, rebuiltGroup } from "@/lib/sidebar-config";
import { usePerpsOi, usePerpsOiScopeHistory } from "@/services/perps";
import { useMatchedReadState, useReadState } from "../shared/read";
import { ReportWaiting } from "../shared/report-parts";
import { useTopOnViewSwitch } from "../shared/useTopOnViewSwitch";
import { OI_FAQ } from "./faq";
import { OiHistoryProvider } from "./history/OiHistoryProvider";
import { newestRead } from "./model";
import { CapsPanel } from "./panels/CapsPanel";
import { CategoryPanel } from "./panels/CategoryPanel";
import { ConcentrationPanel } from "./panels/ConcentrationPanel";
import { DexPanel } from "./panels/DexPanel";
import { DEFAULT_SELECTION, HistoryPanel, type HistorySelection } from "./panels/HistoryPanel";
import { LimitsPanel, limitsNotRead } from "./panels/LimitsPanel";
import { MarketsPanel } from "./panels/MarketsPanel";
import { MoversPanel } from "./panels/MoversPanel";
import { PressurePanel } from "./panels/PressurePanel";
import { RibbonPanel } from "./panels/RibbonPanel";
import { SplitPanel } from "./panels/SplitPanel";
import { OpenInterestReport } from "./report/OpenInterestReport";
import type { OiRead } from "./useOiPanel";

const PERPETUALS = HL_SECTIONS.find((section) => section.id === "perpetuals");

/**
 * The Open interest tab of the Perpetuals section. Two reads are made here and handed to the Screen view and to the
 * Report, so switching view never reads again: the live answer (`/perps/oi`, every panel but one) and the hourly
 * history of the perimeter the visitor chose (`/perps/oi/history`, on its own pace). A market's hourly history is
 * asked for only when a visitor opens one. Every panel shows its own states (loading, stale, partial, empty, failed
 * with a retry), and the history panels wait on their own while the hourly table is built.
 */
function OpenInterestBody() {
  useTopOnViewSwitch();
  const read: OiRead = useReadState(usePerpsOi());
  const [selection, setSelection] = useState<HistorySelection>(DEFAULT_SELECTION);
  const select = useCallback((change: Partial<HistorySelection>) => setSelection((current) => ({ ...current, ...change })), []);
  const hook = usePerpsOiScopeHistory(selection.scope, selection.hours);
  // Only an answer for this perimeter and window counts while a new one loads.
  const history = useMatchedReadState(hook, (answer) => answer.scope === selection.scope && answer.hours === selection.hours);
  const answer = read.data;
  // The top bar says how old the page is: its oldest figure.
  useReportReadTime(answer ? newestRead(answer) : null);
  const section = PERPETUALS ? rebuiltGroup(PERPETUALS) : undefined;
  if (!section) return null;

  return (
    <OiHistoryProvider>
      <SectionHeader section={section} title="Perpetuals" photo={PERPETUALS_PHOTO} activeHref="/perpetuals/open-interest" />
      <ScreenOnly>
        <PanelStack>
          <PanelRow variant="full">
            <RibbonPanel read={read} />
          </PanelRow>
          {/* Stretched: History's chart takes the height Concentration gives the row. */}
          <PanelRow variant="main-side">
            <PhoneFold title="History" summary="Open interest and turnover, hourly">
              <HistoryPanel read={history} ribbon={answer?.ribbon.data ?? null} selection={selection} onSelect={select} />
            </PhoneFold>
            <PhoneFold title="Concentration" summary="How much the largest markets hold">
              <ConcentrationPanel read={read} />
            </PhoneFold>
          </PanelRow>
          {/* Not drawn for a backend that does not send the block. */}
          {(!answer || answer.split) && (
            <PanelRow variant="full">
              <PhoneFold title="Positions or price" summary="Is open interest moving by positions or by price">
                <SplitPanel read={read} />
              </PhoneFold>
            </PanelRow>
          )}
          <PanelRow variant="full">
            <PhoneFold title="Moves" summary="Largest rises and falls over 24 hours">
              <MoversPanel read={read} />
            </PhoneFold>
          </PanelRow>
          <PanelRow variant="full">
            <PhoneFold title="Open interest by market" summary="Every market, its open interest and its changes">
              <MarketsPanel read={read} />
            </PhoneFold>
          </PanelRow>
          <PanelRow align="start" variant="halves">
            <PhoneFold title="By DEX" summary="Open interest of each DEX">
              <DexPanel read={read} />
            </PhoneFold>
            <PhoneFold title="By category" summary="Open interest of each category">
              <CategoryPanel read={read} />
            </PhoneFold>
          </PanelRow>
          <PanelRow align="start" variant="main-side">
            <PhoneFold title="Open interest caps" summary="Markets closest to their cap">
              <CapsPanel read={read} />
            </PhoneFold>
            <div className="flex min-w-0 flex-col gap-[var(--page-gut)] [&>*]:flex-1">
              <PhoneFold title="Cap pressure" summary="HIP-3 markets by share of their cap used">
                <PressurePanel read={read} />
              </PhoneFold>
              {/* While the backend does not read the DEX ceilings, the panel is not drawn. */}
              {!limitsNotRead(read.data) && (
                <PhoneFold title="DEX caps" summary="Open interest against the cap of each DEX">
                  <LimitsPanel read={read} />
                </PhoneFold>
              )}
            </div>
          </PanelRow>
          <Faq items={OI_FAQ} />
        </PanelStack>
      </ScreenOnly>
      <ReportOnly>
        <PanelStack>
          {answer ? <OpenInterestReport data={answer} history={history.data} onRetry={read.refetch} /> : <ReportWaiting failed={read.hasError && !read.isLoading} onRetry={read.refetch} loadingText="Reading the figures" />}
        </PanelStack>
      </ReportOnly>
    </OiHistoryProvider>
  );
}

/** The page of `/perpetuals/open-interest`: the Open interest tab, in a view mode the server read from the address. */
export function PerpetualsOpenInterestPage({ initialView }: { initialView: ViewMode }) {
  return (
    <ViewModeProvider initial={initialView}>
      <OpenInterestBody />
    </ViewModeProvider>
  );
}
