"use client";

import { Faq } from "@/components/socle/Faq";
import { useReportReadTime } from "@/components/socle/page-chrome";
import type { PanelStatus } from "@/components/socle/panel-state";
import { PanelRow, PanelStack } from "@/components/socle/PanelRow";
import { PERPETUALS_PHOTO } from "@/components/socle/photos/perpetuals";
import { SectionHeader } from "@/components/socle/SectionHeader";
import type { ViewMode } from "@/components/socle/view-mode";
import { ReportOnly, ScreenOnly, ViewModeProvider } from "@/components/socle/ViewMode";
import { formatReadTime } from "@/lib/formatters/dateFormatting";
import { HL_SECTIONS, rebuiltGroup } from "@/lib/sidebar-config";
import { isSwitchedOff, useDatOverview } from "@/services/dat";
import { PhoneFold } from "../perpetuals/shared/checkup/PhoneFold";
import { StatusLine } from "../perpetuals/shared/checkup/StatusLine";
import { useReadState } from "../perpetuals/shared/read";
import { ReportWaiting } from "../perpetuals/shared/report-parts";
import { useTopOnViewSwitch } from "../perpetuals/shared/useTopOnViewSwitch";
import { NO_MARKET } from "./columns";
import { againstText, CostPanel } from "./CostPanel";
import { closeOverCost, costChart } from "./costs";
import { DatReport } from "./DatReport";
import { DAT_FAQ } from "./faq";
import { GlancePanel, HoldingsPanel, StatementsPanel } from "./panels";

const SECTION = HL_SECTIONS.find((section) => section.id === "dat");
const DAY_MS = 86_400_000;

function Content() {
  useTopOnViewSwitch();
  const hook = useDatOverview();
  const { data, hasError, isLoading, isStale, refetch } = useReadState(hook);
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

  const costs = data ? costChart(data) : null;
  const costNode = data && !costs ? (
    <StatusLine title="Price and stated cost: not read" action={{ label: "Retry", onClick: refetch }}>The daily closes of HYPE did not come back. The statements do not depend on them.</StatusLine>
  ) : (
    <PhoneFold title="Price and stated cost" summary={costs ? `Close ${costs.lines.map((one) => `${againstText(closeOverCost(costs, one))} ${one.company.ticker}`).join(", ")}` : "Loading"}>
      <CostPanel data={data} status={read} onRetry={refetch} />
    </PhoneFold>
  );

  return (
    <>
      {/* One page: no tab to choose. Under 1181 px the photo credit is hidden too, so the bar would be empty. */}
      {SECTION && <SectionHeader section={{ ...rebuiltGroup(SECTION), tabs: [] }} title="DAT" photo={PERPETUALS_PHOTO} className="max-[1180px]:[&>div:last-child]:hidden min-[1281px]:[&_p]:max-w-none" />}
      <ScreenOnly>
        <PanelStack>
          {line}
          {!failed && (
            <>
              <PanelRow><GlancePanel data={data} state={priced} /></PanelRow>
              <PanelRow><HoldingsPanel data={data} state={priced} /></PanelRow>
              {costNode}
              <PhoneFold title="Every statement" summary={data ? `${data.statements.length} statements of ${data.sum.companies} companies` : "Loading"}>
                <StatementsPanel data={data} state={table} />
              </PhoneFold>
            </>
          )}
          <Faq items={DAT_FAQ} />
        </PanelStack>
      </ScreenOnly>
      <ReportOnly>
        <PanelStack>
          {line}
          {data ? <DatReport data={data} onRetry={refetch} /> : !failed && <ReportWaiting failed={false} onRetry={refetch} />}
        </PanelStack>
      </ReportOnly>
    </>
  );
}

/** The DAT page, Screen and Report from one read. */
export function DatPage({ initialView }: { initialView: ViewMode }) {
  return (
    <ViewModeProvider initial={initialView}>
      <Content />
    </ViewModeProvider>
  );
}
