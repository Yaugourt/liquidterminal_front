"use client";

import { Faq } from "@/components/socle/Faq";
import { useReportReadTime } from "@/components/socle/page-chrome";
import { PERPETUALS_PHOTO } from "@/components/socle/photos/perpetuals";
import { PanelRow, PanelStack } from "@/components/socle/PanelRow";
import { SectionHeader } from "@/components/socle/SectionHeader";
import { ReportOnly, ScreenOnly, ViewModeProvider } from "@/components/socle/ViewMode";
import type { ViewMode } from "@/components/socle/view-mode";
import { HL_SECTIONS, rebuiltGroup } from "@/lib/sidebar-config";
import { ReportWaiting } from "../shared/report-parts";
import { useTopOnViewSwitch } from "../shared/useTopOnViewSwitch";
import { LIQUIDATIONS_FAQ } from "./faq";
import { LiquidationsControls } from "./LiquidationsControls";
import { oldestRead } from "./model";
import { BusiestPanel } from "./panels/BusiestPanel";
import { CascadesPanel } from "./panels/CascadesPanel";
import { LargestPanel } from "./panels/LargestPanel";
import { MarketsPanel } from "./panels/MarketsPanel";
import { RibbonPanel } from "./panels/RibbonPanel";
import { SizesPanel } from "./panels/SizesPanel";
import { TimelinePanel } from "./panels/TimelinePanel";
import { LiquidationsReport } from "./report/LiquidationsReport";
import { useLiquidationsParams, type LiquidationsParams } from "./useLiquidationsParams";
import { useLiquidationsRead } from "./useLiquidationsRead";

const PERPETUALS = HL_SECTIONS.find((section) => section.id === "perpetuals");

/**
 * The Liquidations tab of the Perpetuals section. The answer for the chosen period and scope is read once,
 * here, and handed to the Screen view and to the Report: switching view never reads again, and each period or
 * scope is one read. Every panel shows its own states (loading, stale, partial, empty, failed with a retry,
 * waiting for a period the backend has no copy of yet).
 */
function LiquidationsBody({ initial }: { initial: LiquidationsParams }) {
  useTopOnViewSwitch();
  const [params, setParams] = useLiquidationsParams(initial);
  const read = useLiquidationsRead(params);
  const answer = read.data;
  // The top bar says how old the page is: its oldest figure.
  useReportReadTime(answer ? oldestRead(answer) : null);
  const section = PERPETUALS ? rebuiltGroup(PERPETUALS) : undefined;
  if (!section) return null;

  return (
    <>
      <SectionHeader section={section} title="Perpetuals" photo={PERPETUALS_PHOTO} activeHref="/perpetuals/liquidations" />
      <ScreenOnly>
        <PanelStack>
          <PanelRow variant="full">
            <RibbonPanel read={read} params={params} onChange={setParams} />
          </PanelRow>
          <PanelRow variant="main-side">
            <TimelinePanel read={read} />
            <BusiestPanel read={read} />
          </PanelRow>
          <PanelRow variant="halves">
            <MarketsPanel read={read} />
            <SizesPanel read={read} />
          </PanelRow>
          <PanelRow variant="full">
            <LargestPanel read={read} />
          </PanelRow>
          <PanelRow variant="full">
            <CascadesPanel read={read} />
          </PanelRow>
          <Faq items={LIQUIDATIONS_FAQ} />
        </PanelStack>
      </ScreenOnly>
      <ReportOnly>
        <PanelStack>
          <div className="flex justify-end">
            <LiquidationsControls params={params} onChange={setParams} />
          </div>
          {answer && answer.totals.data && answer.totals.data.events > 0 ? (
            <LiquidationsReport data={answer} />
          ) : (
            <ReportWaiting
              failed={read.hasError && !read.isLoading && !read.notReady}
              onRetry={read.refetch}
              loadingText={read.notReady ? "Preparing this period" : answer ? "Nothing was liquidated in this window" : "Reading the figures"}
            />
          )}
        </PanelStack>
      </ReportOnly>
    </>
  );
}

/** The page of `/perpetuals/liquidations`: the Liquidations tab, in a view mode, a period and a scope the server read from the address. */
export function PerpetualsLiquidationsPage({ initialView, initialParams }: { initialView: ViewMode; initialParams: LiquidationsParams }) {
  return (
    <ViewModeProvider initial={initialView}>
      <LiquidationsBody initial={initialParams} />
    </ViewModeProvider>
  );
}
