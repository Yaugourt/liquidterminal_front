"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Faq } from "@/components/socle/Faq";
import { useReportReadTime } from "@/components/socle/page-chrome";
import { PERPETUALS_PHOTO } from "@/components/socle/photos/perpetuals";
import { PanelRow, PanelStack } from "@/components/socle/PanelRow";
import { SectionHeader } from "@/components/socle/SectionHeader";
import { ReportOnly, ScreenOnly, ViewModeProvider } from "@/components/socle/ViewMode";
import type { ViewMode } from "@/components/socle/view-mode";
import { formatCount } from "@/lib/formatters/numberFormatting";
import { HL_SECTIONS, rebuiltGroup } from "@/lib/sidebar-config";
import { HIP4_SETTLED_DEFAULT_QUERY, useHip4Settled, type Block, type Hip4Settled, type Hip4SettledQuery } from "@/services/hip4";
import { useCalibration } from "@/services/hip4/calibration";
import { PhoneFold, useIsPhone } from "../../perpetuals/shared/checkup/PhoneFold";
import { StatusLine } from "../../perpetuals/shared/checkup/StatusLine";
import { useReadState } from "../../perpetuals/shared/read";
import { ReportWaiting } from "../../perpetuals/shared/report-parts";
import { useTopOnViewSwitch } from "../../perpetuals/shared/useTopOnViewSwitch";
import { MissingLine } from "../shared/MissingLine";
import { calibrationData } from "./calibration";
import { HIP4_CALIBRATION_FAQ, HIP4_SETTLED_FAQ } from "./faq";
import { categoryName, resultsText, spanText } from "./labels";
import { daysFacts, historyLine, newestReadAt, NO_FILTERS, noResults, rangeDays, searchOf } from "./model";
import { AwaitingPanel } from "./panels/AwaitingPanel";
import { BreakdownPanel } from "./panels/BreakdownPanel";
import { CalibrationPanel } from "./panels/CalibrationPanel";
import { DaysPanel } from "./panels/DaysPanel";
import { GlancePanel } from "./panels/GlancePanel";
import { SettledTablePanel } from "./panels/SettledTablePanel";
import { Hip4SettledReport } from "./report/Hip4SettledReport";

const HIP4 = HL_SECTIONS.find((section) => section.id === "hip4");

/** A search is asked once the typing stops this long. */
const SEARCH_DELAY_MS = 300;

/** The summary line a phone shows on a collapsed panel. */
function summaries(answer: Hip4Settled | null) {
  const days = daysFacts(rangeDays(answer?.days.data?.points ?? [], "30d"), answer?.days.readAt ?? null, answer?.glance.data?.coverage.followedSince ?? null);
  const awaiting = answer?.awaiting.data ?? null;
  const lead = answer?.breakdown.data?.byCategory[0] ?? null;
  const held = answer?.table.data ? answer.glance.data?.results ?? null : null;
  return {
    awaiting: awaiting && awaiting.rows.length > 0 ? `${formatCount(awaiting.total)} markets, longest ${spanText(awaiting.rows[0].waitMs)}` : "Past their closing time",
    days: answer?.days.data ? `${resultsText(days.results)} in ${days.days} days` : "Per UTC day, by result",
    breakdown: lead && lead.results > 0 ? `${categoryName(lead.category)}: ${resultsText(lead.results)}` : "By detail, category and deployer",
    list: held === null ? "Search, filters, sort" : `${resultsText(held)}: search, filter, sort`,
  };
}

/**
 * The HIP-4 Settled tab. One read of `/hip4/settled`, every 60 s, whose filters, sort and page shape the list alone: the
 * other panels keep the last answer while another page is read. A tracker switched off or a store not yet written is one
 * line, not four empty panels. On a phone the ribbon comes first and every other panel is folded.
 */
function SettledBody() {
  useTopOnViewSwitch();
  const phone = useIsPhone();
  const [query, setQuery] = useState<Hip4SettledQuery>(HIP4_SETTLED_DEFAULT_QUERY);
  const [text, setText] = useState("");

  useEffect(() => {
    const q = searchOf(text);
    const timer = setTimeout(() => setQuery((current) => (current.q === q ? current : { ...current, q, page: 1 })), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [text]);

  const onQuery = useCallback((patch: Partial<Hip4SettledQuery>) => setQuery((current) => ({ ...current, ...patch, page: 1 })), []);
  const onPage = useCallback((page: number) => setQuery((current) => ({ ...current, page })), []);
  const onClear = useCallback(() => {
    setText("");
    setQuery((current) => ({ ...current, ...NO_FILTERS, page: 1 }));
  }, []);

  const hook = useHip4Settled(query);
  const { last, refetch } = hook;
  // What the panels no filter touches read: the last answer, old once a read after it has failed.
  const read = useReadState<Hip4Settled>({
    data: last,
    isLoading: hook.isLoading,
    error: last ? null : hook.error,
    isStale: last !== null && (hook.isStale || hook.error !== null),
    refetch,
  });

  const calibration = useReadState(useCalibration());
  const figures = calibrationData(calibration.data);

  useReportReadTime(newestReadAt(last));
  const section = HIP4 ? rebuiltGroup(HIP4) : undefined;
  if (!section) return null;

  const failed = last === null && hook.error !== null && !hook.isLoading;
  const nothing = last ? noResults(last) : null;
  const history = last && nothing !== "off" && nothing !== "no-copy" ? historyLine(last) : null;
  const summary = summaries(last);
  const missing = (block: Block<unknown> | undefined) => block !== undefined && block.data === null;

  /** A panel under its block: the line that stands in when the block was not read, a fold on a phone. */
  const panel = (title: string, summaryText: string, block: Block<unknown> | undefined, name: string, plural: boolean, node: ReactNode) => {
    if (missing(block)) return <MissingLine name={name} plural={plural} block={block} onRetry={refetch} />;
    if (!phone) return <PanelRow variant="full">{node}</PanelRow>;
    return (
      <PhoneFold title={title} summary={summaryText}>
        {node}
      </PhoneFold>
    );
  };

  // Nothing awaiting is one line of its own: it needs no fold.
  const awaiting =
    last?.awaiting.data?.total === 0 ? (
      <AwaitingPanel read={read} />
    ) : (
      panel("Awaiting settlement", summary.awaiting, last?.awaiting, "The markets awaiting their result", true, <AwaitingPanel read={read} />)
    );

  return (
    <>
      <SectionHeader section={section} title="HIP-4" photo={PERPETUALS_PHOTO} activeHref="/hip4/settled" />
      <ScreenOnly>
        <PanelStack>
          {failed ? (
            <StatusLine title="The settled markets could not be read" action={{ label: "Retry", onClick: refetch }}>
              The figures did not come back. They are asked again by themselves.
            </StatusLine>
          ) : nothing !== null ? (
            <>
              {nothing === "off" ? (
                <StatusLine title="Results are not shown">The follower of settlements is switched off on the service.</StatusLine>
              ) : nothing === "no-copy" ? (
                <StatusLine title="No result to show yet">The service has not written its first results. They are read again by themselves.</StatusLine>
              ) : (
                <StatusLine title="No settled result is held yet">{history ? history.text : "A result appears here once a market leaves Hyperliquid's list."}</StatusLine>
              )}
              {awaiting}
            </>
          ) : (
            <>
              {history && <StatusLine title={history.title}>{history.text}</StatusLine>}
              {missing(last?.glance) ? (
                <MissingLine name="The glance figures" plural block={last?.glance} onRetry={refetch} />
              ) : (
                <PanelRow variant="full">
                  <GlancePanel read={read} />
                </PanelRow>
              )}
              {awaiting}
              {panel("Results by day", summary.days, last?.days, "The days", true, <DaysPanel read={read} />)}
              {panel("Breakdown", summary.breakdown, last?.breakdown, "The breakdown", false, <BreakdownPanel read={read} />)}
              {/* A backend without the route: no panel. */}
              {calibration.data?.route !== false && panel("Odds against results", figures ? "Does 70% happen 70% of the time?" : "Odds 1 h before the close", undefined, "The odds", true, <CalibrationPanel read={calibration} />)}
              {panel(
                "Settled markets",
                summary.list,
                undefined,
                "The list",
                false,
                <SettledTablePanel read={hook} query={query} onQuery={onQuery} onPage={onPage} text={text} onText={setText} onClear={onClear} />
              )}
            </>
          )}
          <Faq items={figures ? [...HIP4_SETTLED_FAQ, HIP4_CALIBRATION_FAQ] : HIP4_SETTLED_FAQ} />
        </PanelStack>
      </ScreenOnly>
      <ReportOnly>
        <PanelStack>
          {last ? (
            <Hip4SettledReport answer={last} calibration={calibration.data?.route ? calibration.data : null} onRetry={refetch} />
          ) : (
            <ReportWaiting failed={failed} onRetry={refetch} loadingText="Reading the results" />
          )}
        </PanelStack>
      </ReportOnly>
    </>
  );
}

/** The page of `/hip4/settled`: the Settled tab of the HIP-4 section, in a view mode the server read from the address. */
export function Hip4SettledPage({ initialView }: { initialView: ViewMode }) {
  return (
    <ViewModeProvider initial={initialView}>
      <SettledBody />
    </ViewModeProvider>
  );
}
