"use client";

import { useState, type ReactNode } from "react";
import { Faq } from "@/components/socle/Faq";
import { useReportReadTime } from "@/components/socle/page-chrome";
import { PERPETUALS_PHOTO } from "@/components/socle/photos/perpetuals";
import { PanelRow, PanelStack } from "@/components/socle/PanelRow";
import { SectionHeader } from "@/components/socle/SectionHeader";
import { ReportOnly, ScreenOnly, ViewModeProvider } from "@/components/socle/ViewMode";
import type { ViewMode } from "@/components/socle/view-mode";
import { HL_SECTIONS, rebuiltGroup } from "@/lib/sidebar-config";
import { TRADERS_REASON, useTradersActivity, type ActivityHours, type ActivitySeriesWindow, type Block } from "@/services/traders";
import { BlockLine } from "../../hip3/shared/BlockLine";
import { PhoneFold, useIsPhone } from "../../perpetuals/shared/checkup/PhoneFold";
import { StatusLine } from "../../perpetuals/shared/checkup/StatusLine";
import { useReadState } from "../../perpetuals/shared/read";
import { ReportWaiting } from "../../perpetuals/shared/report-parts";
import { useTopOnViewSwitch } from "../../perpetuals/shared/useTopOnViewSwitch";
import { changePercentText, countText, stampText } from "../shared/labels";
import { ACTIVITY_FAQ } from "./faq";
import { HOURS_TEXT } from "./model";
import { ActiveSeriesPanel } from "./panels/ActiveSeriesPanel";
import { ActivityGlancePanel } from "./panels/ActivityGlancePanel";
import { MostActivePanel } from "./panels/MostActivePanel";
import { ActivityReport } from "./report/ActivityReport";

const TRADERS = HL_SECTIONS.find((section) => section.id === "traders");

const readTo = (blocks: ReadonlyArray<Block<unknown>>) => blocks.reduce<number | null>((max, block) => (block.readAt !== null && (max === null || block.readAt > max) ? block.readAt : max), null);

/**
 * The Traders Activity: are more or fewer addresses trading, and which execute the most. One read per choice
 * (`/traders/activity`, again every 60 s). On a phone the glance comes first, the chart and the list are folded.
 */
function ActivityBody() {
  useTopOnViewSwitch();
  const phone = useIsPhone();
  const [series, setSeries] = useState<ActivitySeriesWindow>("30d");
  const [hours, setHours] = useState<ActivityHours>(24);
  const hook = useTradersActivity({ series, hours });
  const read = useReadState(hook);
  const data = read.data;
  const to = data ? readTo([data.glance, data.series, data.mostActive]) : null;

  useReportReadTime(to);
  const section = TRADERS ? rebuiltGroup(TRADERS) : undefined;
  if (!section) return null;

  const retry = read.refetch;
  const isLine = (block: Block<unknown> | undefined) => data !== null && block !== undefined && block.data === null;
  const failed = data === null && read.hasError && !read.isLoading;
  const seriesEmpty = data !== null && data.series.data === null && data.series.reasons.includes(TRADERS_REASON.seriesEmpty);
  const line = (name: string, block: Block<unknown> | undefined) => <BlockLine name={name} block={block!} onRetry={retry} />;
  const s = data?.series.data ?? null;
  const top = data?.mostActive.data?.rows[0] ?? null;

  const seriesNode: ReactNode = seriesEmpty ? (
    <StatusLine title="Active traders, hour by hour">No hourly sample of the 24 hour count is stored yet. The API records one each hour; the chart appears with the first ones.</StatusLine>
  ) : isLine(data?.series) ? (
    line("The hourly count", data?.series)
  ) : (
    <ActiveSeriesPanel read={read} window={series} onWindow={setSeries} />
  );
  const listNode: ReactNode = isLine(data?.mostActive) ? line("The most active addresses", data?.mostActive) : <MostActivePanel read={read} hours={hours} onHours={setHours} phone={phone} />;
  const fold = (title: string, summary: string, node: ReactNode, open: boolean) => (phone && !open ? <PhoneFold title={title} summary={summary}>{node}</PhoneFold> : <PanelRow>{node}</PanelRow>);

  return (
    <>
      <SectionHeader section={section} title="Traders" photo={PERPETUALS_PHOTO} activeHref="/traders/activity" />
      <ScreenOnly>
        <PanelStack>
          {failed ? (
            <StatusLine title="Activity could not be read" action={{ label: "Retry", onClick: retry }}>
              The counts did not come back. They are asked again on their own.
            </StatusLine>
          ) : (
            <>
              {isLine(data?.glance) ? line("The counts of traders", data?.glance) : <PanelRow><ActivityGlancePanel read={read} /></PanelRow>}
              {fold("Active traders", s?.change ? `${changePercentText(s.change.pct)} over the window` : "The 24 hour count, hour by hour", seriesNode, seriesEmpty || isLine(data?.series))}
              {fold("Most active addresses", top ? `First ${countText(top.fills)} fills in ${HOURS_TEXT[hours]}` : "By fills, rows read", listNode, isLine(data?.mostActive))}
            </>
          )}
          {to && <p className="px-1 text-[12px] leading-4 text-text-secondary">{`Data read up to ${stampText(to)}. Each panel gives its own read time.`}</p>}
          <Faq items={ACTIVITY_FAQ} />
        </PanelStack>
      </ScreenOnly>
      <ReportOnly>
        <PanelStack>{data && to ? <ActivityReport data={data} readAt={to} /> : <ReportWaiting failed={read.hasError && !read.isLoading} onRetry={retry} loadingText="Reading the counts" />}</PanelStack>
      </ReportOnly>
    </>
  );
}

/** The page of `/traders/activity`, in a view mode the server read from the address. */
export function TradersActivityPage({ initialView }: { initialView: ViewMode }) {
  return (
    <ViewModeProvider initial={initialView}>
      <ActivityBody />
    </ViewModeProvider>
  );
}
