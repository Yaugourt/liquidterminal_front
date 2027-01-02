"use client";

import { Faq } from "@/components/socle/Faq";
import { useReportReadTime } from "@/components/socle/page-chrome";
import { PERPETUALS_PHOTO } from "@/components/socle/photos/perpetuals";
import { PanelBoard, type BoardRow } from "@/components/socle/PanelBoard";
import type { PanelView } from "@/components/socle/panel-view";
import { PanelStack } from "@/components/socle/PanelRow";
import { PhoneFold } from "../shared/checkup/PhoneFold";
import { SectionHeader } from "@/components/socle/SectionHeader";
import { ReportOnly, ScreenOnly, ViewModeProvider } from "@/components/socle/ViewMode";
import type { ViewMode } from "@/components/socle/view-mode";
import { HL_SECTIONS, rebuiltGroup } from "@/lib/sidebar-config";
import { usePerpsFunding, usePerpsFundingHeat } from "@/services/perps";
import { useReadState } from "../shared/read";
import { ReportWaiting } from "../shared/report-parts";
import { useTopOnViewSwitch } from "../shared/useTopOnViewSwitch";
import { FUNDING_FAQ } from "./faq";
import { FundingHistoryProvider } from "./history/FundingHistoryProvider";
import { newestRead } from "./model";
import { AveragesPanel } from "./panels/AveragesPanel";
import { AverageSpreadPanel } from "./panels/AverageSpreadPanel";
import { ExtremesPanel } from "./panels/ExtremesPanel";
import { FlipsPanel } from "./panels/FlipsPanel";
import { HeatPanel } from "./panels/HeatPanel";
import { LongsSharePanel } from "./panels/LongsSharePanel";
import { PaidPanel } from "./panels/PaidPanel";
import { PairsPanel } from "./panels/PairsPanel";
import { RibbonPanel } from "./panels/RibbonPanel";
import { SegmentsPanel } from "./panels/SegmentsPanel";
import { FundingReport } from "./report/FundingReport";
import type { HeatRead } from "./panels/HeatPanel";
import type { FundingRead } from "./useFundingPanel";

const PERPETUALS = HL_SECTIONS.find((section) => section.id === "perpetuals");

/**
 * The Funding tab of the Perpetuals section. Two reads are made here and handed to the Screen view and to the
 * Report, so switching view never reads again: the live answer (`/perps/funding`, every panel but one) and the
 * hourly heat grid (`/perps/funding/heat`, its own read on its own pace, so the rest of the page never waits for
 * it). A market's hourly history is asked for only when a visitor opens one. Every panel shows its own states
 * (loading, stale, partial, empty, failed with a retry), and the history panels wait on their own while the
 * hourly table is built.
 */
function FundingBody() {
  useTopOnViewSwitch();
  const read: FundingRead = useReadState(usePerpsFunding());
  const heat: HeatRead = useReadState(usePerpsFundingHeat());
  const answer = read.data;
  // The top bar says how old the page is: its oldest figure.
  useReportReadTime(answer ? newestRead(answer) : null);
  const section = PERPETUALS ? rebuiltGroup(PERPETUALS) : undefined;
  if (!section) return null;

  const rows: BoardRow[] = [
    { variant: "full", panels: [{ key: "ribbon", kind: "figures", node: <RibbonPanel read={read} /> }] },
    { variant: "full", panels: [{ key: "extremes", kind: "table", node: <PhoneFold title="Highest and lowest" summary="Highest and lowest annual rates"><ExtremesPanel read={read} /></PhoneFold> }] },
    {
      align: "start",
      variant: "halves",
      panels: [
        { key: "paid", kind: "table", size: "medium", node: <PhoneFold title="Funding in dollars" summary="What each market pays in a day"><PaidPanel read={read} /></PhoneFold> },
        { key: "segments", kind: "table", size: "medium", node: <PhoneFold title="By segment" summary="Median rate by DEX and by category"><SegmentsPanel read={read} /></PhoneFold> },
      ],
    },
    {
      align: "start",
      variant: "main-side",
      panels: [
        { key: "averages", kind: "table", node: <PhoneFold title="Average by market" summary="Average rate over 24 hours and 7 days"><AveragesPanel read={read} /></PhoneFold> },
        { key: "flips", kind: "table", size: "medium", node: <PhoneFold title="Changed side" summary="Markets where the paying side changed"><FlipsPanel read={read} /></PhoneFold> },
      ],
    },
    { variant: "full", panels: [{ key: "heat", kind: "chart", size: "wide", node: <PhoneFold title="Hourly funding" summary="Hour by hour, the 60 largest markets"><HeatPanel read={heat} /></PhoneFold> }] },
    {
      variant: "halves",
      panels: [
        { key: "longs-share", kind: "chart", node: <PhoneFold title="Markets where longs pay" summary="Hour by hour, the largest markets"><LongsSharePanel read={heat} /></PhoneFold> },
        { key: "average-spread", kind: "chart", node: <PhoneFold title="Today against longer averages" summary="Each market over 24 hours, 7 and 30 days"><AverageSpreadPanel read={read} /></PhoneFold> },
      ],
    },
    { variant: "full", panels: [{ key: "pairs", kind: "table", node: <PhoneFold title="Same asset, several DEXs" summary="One asset, its rates on each DEX"><PairsPanel read={read} /></PhoneFold> }] },
  ];

  return (
    <FundingHistoryProvider>
      <SectionHeader section={section} title="Perpetuals" photo={PERPETUALS_PHOTO} activeHref="/perpetuals/funding" />
      <ScreenOnly>
        <PanelStack>
          <PanelBoard rows={rows} />
          <Faq items={FUNDING_FAQ} />
        </PanelStack>
      </ScreenOnly>
      <ReportOnly>
        <PanelStack>
          {answer && answer.headline.data && answer.headline.data.withRate > 0 ? (
            <FundingReport data={answer} heat={heat.data?.grid ?? null} />
          ) : (
            <ReportWaiting failed={read.hasError && !read.isLoading} onRetry={read.refetch} loadingText={answer ? "No market has a funding rate" : "Reading the figures"} />
          )}
        </PanelStack>
      </ReportOnly>
    </FundingHistoryProvider>
  );
}

/** The page of `/perpetuals/funding`: the Funding tab, in the view the server read from the address. */
export function PerpetualsFundingPage({ initialView, initialShow }: { initialView: ViewMode; initialShow: PanelView }) {
  return (
    <ViewModeProvider initial={initialView} show={initialShow}>
      <FundingBody />
    </ViewModeProvider>
  );
}
