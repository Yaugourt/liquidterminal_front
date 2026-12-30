"use client";

import { Faq } from "@/components/socle/Faq";
import { useReportReadTime } from "@/components/socle/page-chrome";
import type { PanelStatus } from "@/components/socle/panel-state";
import { PanelBoard, type BoardRow } from "@/components/socle/PanelBoard";
import type { PanelView } from "@/components/socle/panel-view";
import { PanelStack } from "@/components/socle/PanelRow";
import { usePanelView } from "@/components/socle/PanelView";
import { PhoneFold, useIsPhone } from "@/components/socle/PhoneFold";
import { PERPETUALS_PHOTO } from "@/components/socle/photos/perpetuals";
import { SectionHeader } from "@/components/socle/SectionHeader";
import { StatusLine } from "@/components/socle/StatusLine";
import type { ViewMode } from "@/components/socle/view-mode";
import { ReportOnly, ScreenOnly, ViewModeProvider } from "@/components/socle/ViewMode";
import { formatReadTime } from "@/lib/formatters/dateFormatting";
import { HL_SECTIONS, rebuiltGroup } from "@/lib/sidebar-config";
import { isSwitchedOff, useDatOverview, type DatOverview } from "@/services/dat";
import { useReadState } from "../perpetuals/shared/read";
import { ReportWaiting } from "../perpetuals/shared/report-parts";
import { useTopOnViewSwitch } from "../perpetuals/shared/useTopOnViewSwitch";
import { NO_MARKET } from "./columns";
import { againstText, CostPanel } from "./CostPanel";
import { closeOverCost, costChart } from "./costs";
import { DatReport } from "./DatReport";
import { DAT_FAQ } from "./faq";
import { dayText, paceText, usdText } from "./format";
import { DelayPanel, HeldPanel, ValuePanel } from "./HistoryPanels";
import { delays, longestPace, valueHistory } from "./history";
import { PacePanel } from "./PacePanel";
import { GlancePanel, HoldingsPanel, StatementsPanel } from "./panels";

const SECTION = HL_SECTIONS.find((section) => section.id === "dat");
const DAY_MS = 86_400_000;
/** Heights of the charts, px. Two panels of a row are given the same one; they then grow together. */
const HEIGHTS = { desk: { cost: 280, over: 404, pace: 300 }, phone: { cost: 280, over: 404, pace: 280 } };

/** The one line a phone shows on a folded panel. */
function summaries(data: DatOverview | null) {
  const costs = data && costChart(data);
  const value = data && valueHistory(data);
  const pace = data && longestPace(data);
  const late = data && delays(data);
  return {
    cost: costs ? `Close ${costs.lines.map((one) => `${againstText(closeOverCost(costs, one))} ${one.company.ticker}`).join(", ")}` : "The cost each company states",
    held: data ? data.companies.map(({ ticker }) => ticker).join(", ") : "Each company over time",
    value: value ? `${usdText(value.values[value.values.length - 1])}, est., ${dayText(value.days[value.days.length - 1])}` : "At the daily close of HYPE",
    pace: pace ? `${pace[pace.length - 1].company.ticker}: about ${paceText(pace[pace.length - 1])} HYPE a day, the latest` : "HYPE a day between two statements",
    delay: late ? `${late.median} days in the middle, ${late.longest.days} at most` : "From the day of a figure to its document",
    statements: data ? `${data.statements.length} statements of ${data.sum.companies} companies` : "Loading",
  };
}

function Content() {
  useTopOnViewSwitch();
  const view = usePanelView();
  const heights = HEIGHTS[useIsPhone() ? "phone" : "desk"];
  const hook = useDatOverview();
  const { data, hasError, isLoading, isStale, refetch } = useReadState(hook);
  const summary = summaries(data);
  const market = data?.market;
  const readAt = market?.readAt ?? null;
  // The top bar prints an hour without its day: it says "updated" only for a fresh price of the current UTC day.
  const fresh = market?.status === "ok" && !isStale && readAt !== null && Math.floor(readAt / DAY_MS) === Math.floor(Date.now() / DAY_MS);
  useReportReadTime(fresh ? readAt : null);

  const read: PanelStatus = data ? (isStale ? "stale" : "ready") : "loading";
  const table = { status: read, readAt: null, onRetry: refetch };
  // The statements do not depend on the price: without it their panels stay, "partial".
  const priced = { ...table, status: read !== "ready" || !market || market.status === "ok" ? read : market.status === "stale" ? ("stale" as const) : ("partial" as const), readAt };

  const failed = data === null && hasError && !isLoading;
  const off = isSwitchedOff(hook.error);
  const line = failed ? (
    <StatusLine title={off ? "DAT: off for now" : "The statements could not be read"} action={off ? undefined : { label: "Retry", onClick: refetch }}>
      {off ? "The service has switched this page off." : "The service did not answer. It is asked again by itself."}
    </StatusLine>
  ) : isStale ? (
    <StatusLine title="The last refresh failed" action={{ label: "Retry", onClick: refetch }}>The figures are the ones of the previous answer.</StatusLine>
  ) : market?.status === "unavailable" ? (
    <StatusLine title="Price and supply: not read" action={{ label: "Retry", onClick: refetch }}>{`${NO_MARKET}: no value and no share of the supply is given. The statements do not depend on them.`}</StatusLine>
  ) : market?.status === "stale" && readAt !== null ? (
    <StatusLine title="The price is old">{`The HYPE price and supply were last read ${formatReadTime(readAt, "stamp")}. The values and the shares use them.`}</StatusLine>
  ) : null;

  // Two charts need the daily closes: until they are read, one line stands in their place, and the statements stay.
  const hasCloses = data === null || valueHistory(data) !== null;
  const closesLine = !hasCloses && (
    <StatusLine title="HYPE against the costs, and value by day" action={{ label: "Retry", onClick: refetch }}>Waiting for the daily closes of HYPE. Both charts are drawn once they are read.</StatusLine>
  );
  const rows: BoardRow[] = [
    { panels: [{ key: "glance", kind: "figures", node: <GlancePanel data={data} state={priced} /> }] },
    { panels: [{ key: "holdings", kind: "table", node: <HoldingsPanel data={data} state={priced} /> }] },
    { panels: [{ key: "cost", kind: hasCloses ? "mixed" : "table", size: "wide", node: <PhoneFold title="Price and stated cost" summary={summary.cost}><CostPanel data={data} status={read} onRetry={refetch} height={heights.cost} /></PhoneFold> }] },
    ...(closesLine ? [{ panels: [{ key: "closes", kind: "chart" as const, size: "wide" as const, node: closesLine }] }] : []),
    {
      variant: "halves",
      panels: [
        { key: "held", kind: "chart", node: <PhoneFold title="Is each company adding HYPE?" summary={summary.held}><HeldPanel data={data} state={table} height={heights.over} /></PhoneFold> },
        ...(hasCloses ? [{ key: "value", kind: "chart" as const, node: <PhoneFold title="What is the declared HYPE worth?" summary={summary.value}><ValuePanel data={data} state={table} height={heights.over} /></PhoneFold> }] : []),
      ],
    },
    {
      variant: "halves",
      panels: [
        // Its bars share a row; its table has two lines more than the costs and takes one.
        { key: "pace", kind: "mixed", size: view === "tables" ? "wide" : "medium", node: <PhoneFold title="How fast do the holdings change?" summary={summary.pace}><PacePanel data={data} state={table} height={heights.pace} /></PhoneFold> },
        { key: "delay", kind: "chart", node: <PhoneFold title="How late is a figure known?" summary={summary.delay}><DelayPanel data={data} state={table} height={heights.pace} /></PhoneFold> },
      ],
    },
    { panels: [{ key: "statements", kind: "table", node: <PhoneFold title="Every statement" summary={summary.statements}><StatementsPanel data={data} state={table} /></PhoneFold> }] },
  ];

  return (
    <>
      {/* One page: no tab to choose. Under 1181 px the photo credit is hidden too, so the bar would be empty. */}
      {SECTION && <SectionHeader section={{ ...rebuiltGroup(SECTION), tabs: [] }} title="DAT" photo={PERPETUALS_PHOTO} className="max-[1180px]:[&>div:last-child]:hidden min-[1281px]:[&_p]:max-w-none" />}
      <ScreenOnly>
        <PanelStack>
          {line}
          {!failed && <PanelBoard rows={rows} />}
          <Faq items={DAT_FAQ} />
        </PanelStack>
      </ScreenOnly>
      <ReportOnly>
        <PanelStack>
          {line}
          {closesLine}
          {data ? <DatReport data={data} onRetry={refetch} /> : !failed && <ReportWaiting failed={false} onRetry={refetch} />}
        </PanelStack>
      </ReportOnly>
    </>
  );
}

/** The DAT page, Screen and Report from one read. */
export function DatPage({ initialView, initialShow }: { initialView: ViewMode; initialShow: PanelView }) {
  return (
    <ViewModeProvider initial={initialView} show={initialShow}>
      <Content />
    </ViewModeProvider>
  );
}
