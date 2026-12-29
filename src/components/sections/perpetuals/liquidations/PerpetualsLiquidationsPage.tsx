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
import { feedLabel } from "../shared/liquidation-feed";
import { ReportWaiting } from "../shared/report-parts";
import { useTopOnViewSwitch } from "../shared/useTopOnViewSwitch";
import { LIQUIDATIONS_FAQ } from "./faq";
import { LiquidationsControls } from "./LiquidationsControls";
import { newestRead } from "./model";
import { BusiestPanel } from "./panels/BusiestPanel";
import { CascadesPanel } from "./panels/CascadesPanel";
import { CountPanel } from "./panels/CountPanel";
import { LargestPanel } from "./panels/LargestPanel";
import { MarketsPanel } from "./panels/MarketsPanel";
import { RibbonPanel } from "./panels/RibbonPanel";
import { SizeMirrorPanel } from "./panels/SizeMirrorPanel";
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
  useReportReadTime(answer ? newestRead(answer) : null);
  const section = PERPETUALS ? rebuiltGroup(PERPETUALS) : undefined;
  if (!section) return null;

  const rows: BoardRow[] = [
    { variant: "full", panels: [{ key: "ribbon", kind: "figures", node: <RibbonPanel read={read} params={params} onChange={setParams} /> }] },
    {
      variant: "main-side",
      panels: [
        { key: "timeline", kind: "chart", size: "wide", node: <PhoneFold title="Timeline" summary="Longs and shorts liquidated over time"><TimelinePanel read={read} /></PhoneFold> },
        { key: "busiest", kind: "table", size: "medium", node: <PhoneFold title="Busiest periods" summary="The busiest periods against the median"><BusiestPanel read={read} /></PhoneFold> },
      ],
    },
    {
      variant: "halves",
      panels: [
        { key: "count", kind: "chart", node: <PhoneFold title="Number of liquidations" summary="Events over time, longs and shorts"><CountPanel read={read} /></PhoneFold> },
        { key: "size-shares", kind: "chart", node: <PhoneFold title="Events against dollars" summary="Share of events and of dollars by size"><SizeMirrorPanel read={read} /></PhoneFold> },
      ],
    },
    {
      align: "start",
      variant: "halves",
      panels: [
        { key: "markets", kind: "table", node: <PhoneFold title="By market" summary="Liquidated amount of each market"><MarketsPanel read={read} /></PhoneFold> },
        { key: "sizes", kind: "table", node: <PhoneFold title="By size" summary="Events and dollars by size of event"><SizesPanel read={read} /></PhoneFold> },
      ],
    },
    { variant: "full", panels: [{ key: "largest", kind: "table", node: <PhoneFold title="Largest liquidations" summary="The largest single liquidations"><LargestPanel read={read} /></PhoneFold> }] },
    { variant: "full", panels: [{ key: "cascades", kind: "table", node: <PhoneFold title="Busiest minutes" summary="The minutes that liquidated the most"><CascadesPanel read={read} /></PhoneFold> }] },
  ];

  return (
    <>
      <SectionHeader section={section} title="Perpetuals" photo={PERPETUALS_PHOTO} activeHref="/perpetuals/liquidations" />
      <ScreenOnly>
        <PanelStack>
          <PanelBoard rows={rows} />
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
              loadingText={read.notReady ? "Preparing this period" : answer ? (feedLabel(answer.totals.reasons, answer.quality.data?.lastEventAt) ?? "Nothing was liquidated in this window") : "Reading the figures"}
            />
          )}
        </PanelStack>
      </ReportOnly>
    </>
  );
}

/** The page of `/perpetuals/liquidations`: the Liquidations tab, in the view, the period and the scope the server read from the address. */
export function PerpetualsLiquidationsPage({ initialView, initialShow, initialParams }: { initialView: ViewMode; initialShow: PanelView; initialParams: LiquidationsParams }) {
  return (
    <ViewModeProvider initial={initialView} show={initialShow}>
      <LiquidationsBody initial={initialParams} />
    </ViewModeProvider>
  );
}
