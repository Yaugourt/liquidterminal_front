"use client";

import type { ReactNode } from "react";
import { Faq } from "@/components/socle/Faq";
import { useReportReadTime } from "@/components/socle/page-chrome";
import { PERPETUALS_PHOTO } from "@/components/socle/photos/perpetuals";
import { PanelRow, PanelStack } from "@/components/socle/PanelRow";
import { SectionHeader } from "@/components/socle/SectionHeader";
import { ReportOnly, ScreenOnly, ViewModeProvider } from "@/components/socle/ViewMode";
import type { ViewMode } from "@/components/socle/view-mode";
import { formatUtcDay } from "@/lib/formatters/dateFormatting";
import { HL_SECTIONS, rebuiltGroup } from "@/lib/sidebar-config";
import { useHip4Activity, useHip4ActivityHistory, type Block, type Hip4Activity, type Hip4ActivityHistory } from "@/services/hip4";
import { pctText } from "../../hip3/shared/labels";
import { PhoneFold, useIsPhone } from "../../perpetuals/shared/checkup/PhoneFold";
import { StatusLine } from "../../perpetuals/shared/checkup/StatusLine";
import { useReadState } from "../../perpetuals/shared/read";
import { ReportWaiting } from "../../perpetuals/shared/report-parts";
import { useTopOnViewSwitch } from "../../perpetuals/shared/useTopOnViewSwitch";
import { categoryText } from "../shared/labels";
import { MissingLine } from "../shared/MissingLine";
import { hip4ActivityFaq } from "./faq";
import { hourText, MEASURES, sizeText } from "./labels";
import { heldByFirst, hourFacts, newestReadAt, partOf } from "./model";
import { FillsPanel } from "./panels/FillsPanel";
import { GlancePanel } from "./panels/GlancePanel";
import { HistoryPanel } from "./panels/HistoryPanel";
import { HoursPanel } from "./panels/HoursPanel";
import { SizesPanel } from "./panels/SizesPanel";
import { TradedPanel } from "./panels/TradedPanel";
import { WherePanel } from "./panels/WherePanel";
import { Hip4ActivityReport } from "./report/Hip4ActivityReport";

const HIP4 = HL_SECTIONS.find((section) => section.id === "hip4");

/** The summary line a phone shows on a collapsed panel (one short line of figures). */
function summaries(activity: Hip4Activity | null, history: Hip4ActivityHistory | null) {
  const days = history?.days.data?.points ?? [];
  const last = days.length > 0 ? days[days.length - 1] : null;
  const category = activity?.where.data?.byCategory[0] ?? null;
  const held = heldByFirst(activity?.mostTraded.data?.rows ?? [], 10);
  const month = history?.hours.data?.month ?? null;
  const busiest = month ? hourFacts(month, "fills")?.busiest : null;
  const sizes = activity?.sizes.data ?? null;
  const single = sizes && sizes.fills > 0 ? sizes.classes[0] : null;
  const singleShare = single && sizes ? partOf(single.fills, sizes.fills) : null;
  return {
    history: last ? `${MEASURES[0].text(last.fills)} fills on ${formatUtcDay(last.at)}` : "Fills, notional, fees and users per day",
    where: category && category.shareOfContracts !== null ? `${categoryText(category.category)}: ${pctText(category.shareOfContracts)} of contracts` : "By category and by deployer",
    traded: held ? `The first ${held.markets} hold ${pctText(held.share)} of contracts` : "By contracts of the last 24 hours",
    hours: busiest ? `Most fills at ${hourText(busiest.hour)} UTC` : "Mean per UTC hour",
    sizes: single && singleShare !== null ? `${sizeText(single)} contract: ${pctText(singleShare)} of fills` : "In contracts, by the size of the line",
    fills: "Newest first, one line per side",
  };
}

/**
 * The HIP-4 Activity tab. Three reads, each on its own clock: the minute figures (`/hip4/activity`, 60 s), the days and
 * hours (`/hip4/activity/history`, 10 minutes) and the latest fills, read by their own panel (10 s while it is mounted).
 * A read or a block that fails is one line where its panels were and never empties another. On a phone the ribbon comes
 * first and every other panel is folded.
 */
function ActivityBody() {
  useTopOnViewSwitch();
  const phone = useIsPhone();
  const activityHook = useHip4Activity();
  const historyHook = useHip4ActivityHistory();
  const activity = useReadState(activityHook);
  const history = useReadState(historyHook);
  const summary = summaries(activity.data, history.data);

  useReportReadTime(newestReadAt(activity.data, history.data));
  const section = HIP4 ? rebuiltGroup(HIP4) : undefined;
  if (!section) return null;

  const activityFailed = activity.data === null && activity.hasError && !activity.isLoading;
  const historyFailed = history.data === null && history.hasError && !history.isLoading;
  const missing = (block: Block<unknown> | undefined) => block !== undefined && block.data === null;

  /** A panel under its block: the line that stands in when the block was not read, a fold on a phone. */
  const panel = (title: string, summaryText: string, block: Block<unknown> | undefined, name: string, plural: boolean, retry: () => void, node: ReactNode) => {
    if (missing(block)) return <MissingLine name={name} plural={plural} block={block} onRetry={retry} />;
    if (!phone) return <PanelRow variant="full">{node}</PanelRow>;
    return (
      <PhoneFold title={title} summary={summaryText}>
        {node}
      </PhoneFold>
    );
  };

  const failedLine = (title: string, retry: () => void) => (
    <StatusLine title={title} action={{ label: "Retry", onClick: retry }}>
      The figures did not come back. They are asked again by themselves.
    </StatusLine>
  );

  const { refetch } = activity;
  const retryHistory = history.refetch;

  return (
    <>
      <SectionHeader section={section} title="HIP-4" photo={PERPETUALS_PHOTO} activeHref="/hip4/activity" />
      <ScreenOnly>
        <PanelStack>
          {activityFailed ? (
            failedLine("The HIP-4 activity could not be read", refetch)
          ) : missing(activity.data?.glance) ? (
            <MissingLine name="The glance figures" plural block={activity.data?.glance} onRetry={refetch} />
          ) : (
            <PanelRow variant="full">
              <GlancePanel read={activity} />
            </PanelRow>
          )}
          {historyFailed
            ? failedLine("The HIP-4 days and hours could not be read", retryHistory)
            : panel("Activity history", summary.history, history.data?.days, "The history", false, retryHistory, <HistoryPanel read={history} />)}
          {!activityFailed && (
            <>
              {panel("Where the contracts are", summary.where, activity.data?.where, "Where the contracts are", false, refetch, <WherePanel read={activity} />)}
              {panel("Most traded markets", summary.traded, activity.data?.mostTraded, "The most traded markets", true, refetch, <TradedPanel read={activity} />)}
            </>
          )}
          {!historyFailed && panel("When in the day", summary.hours, history.data?.hours, "The hours of the day", true, retryHistory, <HoursPanel read={history} />)}
          {!activityFailed && panel("Fill sizes", summary.sizes, activity.data?.sizes, "The fill sizes", true, refetch, <SizesPanel read={activity} />)}
          {panel("Latest fills", summary.fills, undefined, "The latest fills", true, refetch, <FillsPanel />)}
          <Faq items={hip4ActivityFaq(history.data?.days.data?.steps ?? [])} />
        </PanelStack>
      </ScreenOnly>
      <ReportOnly>
        <PanelStack>
          {activity.data || history.data ? (
            <Hip4ActivityReport
              activity={activity.data}
              history={history.data}
              onRetry={() => {
                refetch();
                retryHistory();
              }}
            />
          ) : (
            <ReportWaiting failed={activityFailed && historyFailed} onRetry={refetch} loadingText="Reading the figures" />
          )}
        </PanelStack>
      </ReportOnly>
    </>
  );
}

/** The page of `/hip4/activity`: the Activity tab of the HIP-4 section, in a view mode the server read from the address. */
export function Hip4ActivityPage({ initialView }: { initialView: ViewMode }) {
  return (
    <ViewModeProvider initial={initialView}>
      <ActivityBody />
    </ViewModeProvider>
  );
}
