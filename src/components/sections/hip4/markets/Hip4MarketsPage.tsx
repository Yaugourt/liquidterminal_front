"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Faq } from "@/components/socle/Faq";
import { useReportReadTime } from "@/components/socle/page-chrome";
import { PERPETUALS_PHOTO } from "@/components/socle/photos/perpetuals";
import { PanelRow, PanelStack } from "@/components/socle/PanelRow";
import { SectionHeader } from "@/components/socle/SectionHeader";
import { ReportOnly, ScreenOnly, useViewMode, ViewModeProvider } from "@/components/socle/ViewMode";
import type { ViewMode } from "@/components/socle/view-mode";
import { HL_SECTIONS, rebuiltGroup } from "@/lib/sidebar-config";
import { CONTRACT_MISMATCH, HIP4_MARKETS_DEFAULT_QUERY, hip4MarketsKey, useHip4Markets, type Block, type Hip4Markets, type Hip4MarketsQuery } from "@/services/hip4";
import { PhoneFold, useIsPhone } from "../../perpetuals/shared/checkup/PhoneFold";
import { StatusLine } from "../../perpetuals/shared/checkup/StatusLine";
import { useReadState } from "../../perpetuals/shared/read";
import { ReportWaiting } from "../../perpetuals/shared/report-parts";
import { useTopOnViewSwitch } from "../../perpetuals/shared/useTopOnViewSwitch";
import { searchOf } from "../settled/model";
import { MissingLine } from "../shared/MissingLine";
import { HIP4_MARKETS_FAQ } from "./faq";
import { marketsText } from "./labels";
import { newestReadAt, NO_FILTERS, scheduleFacts } from "./model";
import { GlancePanel } from "./panels/GlancePanel";
import { MarketsTablePanel } from "./panels/MarketsTablePanel";
import { OddsPanel } from "./panels/OddsPanel";
import { SchedulePanel } from "./panels/SchedulePanel";
import { Hip4MarketsReport } from "./report/Hip4MarketsReport";

const HIP4 = HL_SECTIONS.find((section) => section.id === "hip4");

/** A search is asked once the typing stops this long. */
const SEARCH_DELAY_MS = 300;

/** The summary line a phone shows on a collapsed panel. */
function summaries(answer: Hip4Markets | null) {
  const days = answer?.schedule.data?.days ?? null;
  const listed = answer?.glance.data?.marketsOpen.total ?? null;
  return {
    schedule: days ? `${marketsText(scheduleFacts(days).within)} close in ${days.length} days` : "Per UTC day, by category",
    list: listed === null ? "Search, filters, sort" : `${marketsText(listed)}: search, filter, sort`,
  };
}

/**
 * The HIP-4 Markets tab. One read of `/hip4/markets`, every 60 s, whose filters, sort and page shape the list alone: the
 * other panels keep the last answer while another page is read. The Report is about every market, so it reads the route
 * with no parameter: switching to it with a filter set is one read. On a phone the ribbon comes first and every other
 * panel is folded.
 */
function MarketsBody() {
  useTopOnViewSwitch();
  const phone = useIsPhone();
  const report = useViewMode() === "report";
  const [query, setQuery] = useState<Hip4MarketsQuery>(HIP4_MARKETS_DEFAULT_QUERY);
  const [text, setText] = useState("");

  useEffect(() => {
    const q = searchOf(text);
    const timer = setTimeout(() => setQuery((current) => (current.q === q ? current : { ...current, q, page: 1 })), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [text]);

  const onQuery = useCallback((patch: Partial<Hip4MarketsQuery>) => setQuery((current) => ({ ...current, ...patch, page: 1 })), []);
  const onPage = useCallback((page: number) => setQuery((current) => ({ ...current, page })), []);
  const onClear = useCallback(() => {
    setText("");
    setQuery((current) => ({ ...current, ...NO_FILTERS, page: 1 }));
  }, []);

  const asked = report ? HIP4_MARKETS_DEFAULT_QUERY : query;
  const hook = useHip4Markets(asked);
  const { last, refetch } = hook;
  // What the panels no filter touches read: the last answer, old once a read after it has failed.
  const read = useReadState<Hip4Markets>({
    data: last,
    isLoading: hook.isLoading,
    error: last ? null : hook.error,
    isStale: last !== null && (hook.isStale || hook.error !== null),
    refetch,
  });

  useReportReadTime(newestReadAt(last));
  const section = HIP4 ? rebuiltGroup(HIP4) : undefined;
  if (!section) return null;

  const failed = last === null && hook.error !== null && !hook.isLoading;
  const nothing = last?.glance.data?.marketsOpen.total === 0;
  const summary = summaries(last);
  const missing = (block: Block<unknown> | undefined) => block !== undefined && block.data === null;
  const unfiltered = hook.data?.key === hip4MarketsKey(HIP4_MARKETS_DEFAULT_QUERY) && hook.data.known ? hook.data.answer : null;

  /** A panel under its block: the line that stands in when the block was not read, a fold on a phone. */
  const panel = (title: string, summaryText: string, block: Block<unknown> | undefined, name: string, node: ReactNode) => {
    if (missing(block)) return <MissingLine name={name} block={block} onRetry={refetch} />;
    if (!phone) return <PanelRow variant="full">{node}</PanelRow>;
    return (
      <PhoneFold title={title} summary={summaryText}>
        {node}
      </PhoneFold>
    );
  };

  return (
    <>
      <SectionHeader section={section} title="HIP-4" photo={PERPETUALS_PHOTO} activeHref="/hip4/markets" />
      <ScreenOnly>
        <PanelStack>
          {failed ? (
            <StatusLine title="The markets could not be read" action={{ label: "Retry", onClick: refetch }}>
              The figures did not come back. They are asked again by themselves.
            </StatusLine>
          ) : nothing ? (
            <StatusLine title="No market is open">A market appears here as soon as Hyperliquid lists one.</StatusLine>
          ) : (
            <>
              {missing(last?.glance) ? (
                <MissingLine name="The glance figures" plural block={last?.glance} onRetry={refetch} />
              ) : (
                <PanelRow variant="full">
                  <GlancePanel read={read} />
                </PanelRow>
              )}
              {panel("Closing schedule", summary.schedule, last?.schedule, "The closing schedule", <SchedulePanel read={read} />)}
              {/* An answer from before this block has none, and nothing is missing then. */}
              {last?.odds.reasons.includes(CONTRACT_MISMATCH) ? null : panel("Odds by strike", "Where the quotes put a price at the close", last?.odds, "The odds by strike", <OddsPanel read={read} />)}
              {panel(
                "All markets",
                summary.list,
                undefined,
                "The list",
                <MarketsTablePanel read={hook} query={query} onQuery={onQuery} onPage={onPage} text={text} onText={setText} onClear={onClear} />
              )}
            </>
          )}
          <Faq items={HIP4_MARKETS_FAQ} />
        </PanelStack>
      </ScreenOnly>
      <ReportOnly>
        <PanelStack>
          {unfiltered ? (
            <Hip4MarketsReport answer={unfiltered} onRetry={refetch} />
          ) : (
            <ReportWaiting failed={hook.error !== null && !hook.isLoading} onRetry={refetch} loadingText="Reading the markets" />
          )}
        </PanelStack>
      </ReportOnly>
    </>
  );
}

/** The page of `/hip4/markets`: the Markets tab of the HIP-4 section, in a view mode the server read from the address. */
export function Hip4MarketsPage({ initialView }: { initialView: ViewMode }) {
  return (
    <ViewModeProvider initial={initialView}>
      <MarketsBody />
    </ViewModeProvider>
  );
}
