"use client";

import { useEffect, useRef } from "react";
import { Faq } from "@/components/socle/Faq";
import { useReportReadTime } from "@/components/socle/page-chrome";
import { PERPETUALS_PHOTO } from "@/components/socle/photos/perpetuals";
import { PanelRow, PanelStack } from "@/components/socle/PanelRow";
import { SectionHeader } from "@/components/socle/SectionHeader";
import { ReportOnly, ScreenOnly, useViewMode, ViewModeProvider } from "@/components/socle/ViewMode";
import type { ViewMode } from "@/components/socle/view-mode";
import { HL_SECTIONS, rebuiltGroup } from "@/lib/sidebar-config";
import { usePerpsMarkets } from "@/services/perps";
import { useReadState } from "../shared/read";
import { ReportWaiting } from "../shared/report-parts";
import { MARKETS_FAQ } from "./faq";
import { AllMarketsPanel } from "./panels/AllMarketsPanel";
import { CapPanel } from "./panels/CapPanel";
import { CategoriesPanel } from "./panels/CategoriesPanel";
import { GlancePanel } from "./panels/GlancePanel";
import { LeveragePanel } from "./panels/LeveragePanel";
import { MovesPanel } from "./panels/MovesPanel";
import { MarketsReport } from "./report/MarketsReport";
import { oldestOf } from "./useMarketsPanel";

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
 * The Markets tab of the Perpetuals section. The list is read once, here, and handed to the Screen view and
 * to the Report: switching view never reads again. Every figure is worked out from the rows of that one
 * answer, and every panel shows its own states (loading, stale, partial, empty, failed with a retry).
 */
function MarketsBody() {
  useTopOnViewSwitch();
  const markets = usePerpsMarkets();
  const read = useReadState(markets);
  const answer = markets.data;
  // The top bar says how old the page is: its oldest figure.
  useReportReadTime(answer ? oldestOf(answer.readAt, answer.capsReadAt, answer.categoriesReadAt) : null);
  const section = PERPETUALS ? rebuiltGroup(PERPETUALS) : undefined;
  if (!section) return null;

  return (
    <>
      <SectionHeader section={section} title="Perpetuals" photo={PERPETUALS_PHOTO} activeHref="/perpetuals/markets" />
      <ScreenOnly>
        <PanelStack>
          <PanelRow variant="full">
            <GlancePanel read={read} />
          </PanelRow>
          <PanelRow variant="halves">
            <MovesPanel read={read} />
            <CapPanel read={read} />
          </PanelRow>
          <PanelRow variant="full">
            <AllMarketsPanel read={read} />
          </PanelRow>
          <PanelRow variant="halves">
            <CategoriesPanel read={read} />
            <LeveragePanel read={read} />
          </PanelRow>
          <Faq items={MARKETS_FAQ} />
        </PanelStack>
      </ScreenOnly>
      <ReportOnly>
        <PanelStack>
          {answer && answer.rows.length > 0 ? <MarketsReport data={answer} /> : <ReportWaiting failed={read.hasError && !read.isLoading} onRetry={read.refetch} loadingText={answer ? "No market to report" : "Reading the figures"} />}
        </PanelStack>
      </ReportOnly>
    </>
  );
}

/** The page of `/perpetuals/markets`: the Markets tab, in a view mode the server read from the address. */
export function PerpetualsMarketsPage({ initialView }: { initialView: ViewMode }) {
  return (
    <ViewModeProvider initial={initialView}>
      <MarketsBody />
    </ViewModeProvider>
  );
}
