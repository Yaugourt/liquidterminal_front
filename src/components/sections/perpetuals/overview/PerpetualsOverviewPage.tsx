"use client";

import { useEffect, useMemo, useRef } from "react";
import { Faq } from "@/components/socle/Faq";
import { useReportReadTime } from "@/components/socle/page-chrome";
import { PERPETUALS_PHOTO } from "@/components/socle/photos/perpetuals";
import { PanelRow, PanelStack } from "@/components/socle/PanelRow";
import { SectionHeader } from "@/components/socle/SectionHeader";
import { ReportOnly, ScreenOnly, useViewMode, ViewModeProvider } from "@/components/socle/ViewMode";
import type { ViewMode } from "@/components/socle/view-mode";
import { HL_SECTIONS, rebuiltGroup } from "@/lib/sidebar-config";
import { usePerpsOverview, usePerpsSeries } from "@/services/perps";
import { OVERVIEW_FAQ } from "./faq";
import { CategoriesPanel } from "./panels/CategoriesPanel";
import { DexPanel } from "./panels/DexPanel";
import { FundingPanel } from "./panels/FundingPanel";
import { LargestPanel } from "./panels/LargestPanel";
import { LiquidationsPanel } from "./panels/LiquidationsPanel";
import { MovesPanel } from "./panels/MovesPanel";
import { OrderCostPanel } from "./panels/OrderCostPanel";
import { RevenuePanel } from "./panels/RevenuePanel";
import { RibbonPanel } from "./panels/RibbonPanel";
import { TwapFlowPanel } from "./panels/TwapFlowPanel";
import { OverviewReport } from "./report/OverviewReport";
import { oldestReadAt, type OverviewRead } from "./useBlockPanel";

const PERPETUALS = HL_SECTIONS.find((section) => section.id === "perpetuals");

/**
 * Switching between Screen and Report lands at the top of the new view: the two have different heights, so
 * the old offset would drop the reader in the middle of a chapter or past the end of the page. The first
 * paint is left alone (a link to a chapter of the Report keeps its anchor).
 */
function useTopOnViewSwitch() {
  const mode = useViewMode();
  const previous = useRef(mode);
  useEffect(() => {
    if (previous.current === mode) return;
    previous.current = mode;
    window.scrollTo({ top: 0 });
  }, [mode]);
}

/**
 * The Overview tab of the Perpetuals section. The data is read once, here, and handed to the Screen view
 * and to the Report: switching view never reads again. The page shows every state of every panel (loading,
 * stale, partial, empty, failed with a retry) by itself, and never goes blank.
 */
function OverviewBody() {
  useTopOnViewSwitch();
  const overview = usePerpsOverview();
  const lines = usePerpsSeries();
  const read = useMemo<OverviewRead>(
    () => ({ data: overview.data, isLoading: overview.isLoading, hasError: overview.error !== null, isStale: overview.isStale, refetch: overview.refetch }),
    [overview.data, overview.isLoading, overview.error, overview.isStale, overview.refetch]
  );
  // The top bar says how old the page is: its oldest figure.
  useReportReadTime(oldestReadAt(overview.data));
  const series = lines.data;
  const section = PERPETUALS ? rebuiltGroup(PERPETUALS) : undefined;
  if (!section) return null;

  return (
    <>
      <SectionHeader section={section} title="Perpetuals" photo={PERPETUALS_PHOTO} activeHref="/perpetuals" />
      <ScreenOnly>
        <PanelStack>
          <PanelRow variant="full">
            <RibbonPanel read={read} />
          </PanelRow>
          <PanelRow variant="halves">
            <MovesPanel read={read} series={series} />
            <FundingPanel read={read} series={series} />
          </PanelRow>
          <PanelRow variant="full">
            <LargestPanel read={read} series={series} />
          </PanelRow>
          <PanelRow variant="thirds">
            <CategoriesPanel read={read} />
            <DexPanel read={read} />
            <OrderCostPanel read={read} />
          </PanelRow>
          <PanelRow variant="main-side">
            <LiquidationsPanel read={read} />
            <TwapFlowPanel read={read} />
          </PanelRow>
          <PanelRow variant="full">
            <RevenuePanel read={read} />
          </PanelRow>
          <Faq items={OVERVIEW_FAQ} />
        </PanelStack>
      </ScreenOnly>
      <ReportOnly>
        <PanelStack>{overview.data ? <OverviewReport overview={overview.data} series={series} /> : <ReportWaiting failed={read.hasError && !read.isLoading} onRetry={read.refetch} />}</PanelStack>
      </ReportOnly>
    </>
  );
}

/** The Report before any answer: a short line while it loads, or the failure with its retry. */
function ReportWaiting({ failed, onRetry }: { failed: boolean; onRetry: () => void }) {
  return (
    <div role="status" className="flex min-h-[240px] flex-col items-center justify-center gap-3 rounded-panel bg-surface text-[14px] text-text-secondary">
      <span>{failed ? "The Report could not be read" : "Reading the figures"}</span>
      {failed && (
        <button type="button" onClick={onRetry} className="focus-ring inline-flex h-8 items-center rounded-control border border-border-strong px-3 text-[13px] font-medium text-text-primary hover:bg-surface-2">
          Retry
        </button>
      )}
    </div>
  );
}

/** The page of `/perpetuals`: the Overview, in a view mode the server read from the address. */
export function PerpetualsOverviewPage({ initialView }: { initialView: ViewMode }) {
  return (
    <ViewModeProvider initial={initialView}>
      <OverviewBody />
    </ViewModeProvider>
  );
}
