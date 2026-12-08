"use client";

import { Faq } from "@/components/socle/Faq";
import { useReportReadTime } from "@/components/socle/page-chrome";
import { PERPETUALS_PHOTO } from "@/components/socle/photos/perpetuals";
import { PanelRow, PanelStack } from "@/components/socle/PanelRow";
import { SectionHeader } from "@/components/socle/SectionHeader";
import { ReportOnly, ScreenOnly, ViewModeProvider } from "@/components/socle/ViewMode";
import type { ViewMode } from "@/components/socle/view-mode";
import { HL_SECTIONS, rebuiltGroup } from "@/lib/sidebar-config";
import { usePerpsFunding } from "@/services/perps";
import { useReadState } from "../shared/read";
import { ReportWaiting } from "../shared/report-parts";
import { useTopOnViewSwitch } from "../shared/useTopOnViewSwitch";
import { FUNDING_FAQ } from "./faq";
import { oldestRead } from "./model";
import { AveragesPanel } from "./panels/AveragesPanel";
import { ExtremesPanel } from "./panels/ExtremesPanel";
import { FlipsPanel } from "./panels/FlipsPanel";
import { PaidPanel } from "./panels/PaidPanel";
import { PairsPanel } from "./panels/PairsPanel";
import { RibbonPanel } from "./panels/RibbonPanel";
import { SegmentsPanel } from "./panels/SegmentsPanel";
import { FundingReport } from "./report/FundingReport";
import type { FundingRead } from "./useFundingPanel";

const PERPETUALS = HL_SECTIONS.find((section) => section.id === "perpetuals");

/**
 * The Funding tab of the Perpetuals section. The answer is read once, here, and handed to the Screen view and
 * to the Report: switching view never reads again. Every panel shows its own states (loading, stale, partial,
 * empty, failed with a retry), and the two history panels wait on their own while the hourly table is built.
 */
function FundingBody() {
  useTopOnViewSwitch();
  const read: FundingRead = useReadState(usePerpsFunding());
  const answer = read.data;
  // The top bar says how old the page is: its oldest figure.
  useReportReadTime(answer ? oldestRead(answer) : null);
  const section = PERPETUALS ? rebuiltGroup(PERPETUALS) : undefined;
  if (!section) return null;

  return (
    <>
      <SectionHeader section={section} title="Perpetuals" photo={PERPETUALS_PHOTO} activeHref="/perpetuals/funding" />
      <ScreenOnly>
        <PanelStack>
          <PanelRow variant="full">
            <RibbonPanel read={read} />
          </PanelRow>
          <PanelRow variant="full">
            <ExtremesPanel read={read} />
          </PanelRow>
          <PanelRow variant="halves">
            <PaidPanel read={read} />
            <SegmentsPanel read={read} />
          </PanelRow>
          <PanelRow variant="main-side">
            <AveragesPanel read={read} />
            <FlipsPanel read={read} />
          </PanelRow>
          <PanelRow variant="full">
            <PairsPanel read={read} />
          </PanelRow>
          <Faq items={FUNDING_FAQ} />
        </PanelStack>
      </ScreenOnly>
      <ReportOnly>
        <PanelStack>
          {answer && answer.headline.data && answer.headline.data.withRate > 0 ? (
            <FundingReport data={answer} />
          ) : (
            <ReportWaiting failed={read.hasError && !read.isLoading} onRetry={read.refetch} loadingText={answer ? "No market has a funding rate" : "Reading the figures"} />
          )}
        </PanelStack>
      </ReportOnly>
    </>
  );
}

/** The page of `/perpetuals/funding`: the Funding tab, in a view mode the server read from the address. */
export function PerpetualsFundingPage({ initialView }: { initialView: ViewMode }) {
  return (
    <ViewModeProvider initial={initialView}>
      <FundingBody />
    </ViewModeProvider>
  );
}
