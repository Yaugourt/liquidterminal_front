"use client";

import type { ReactNode } from "react";
import { Faq } from "@/components/socle/Faq";
import { useReportReadTime } from "@/components/socle/page-chrome";
import { PERPETUALS_PHOTO } from "@/components/socle/photos/perpetuals";
import { PanelBoard, type BoardPanel, type BoardRow } from "@/components/socle/PanelBoard";
import { usePanelView } from "@/components/socle/PanelView";
import type { PanelView } from "@/components/socle/panel-view";
import { PanelStack } from "@/components/socle/PanelRow";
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
import { concentration, ranksToHold } from "./charts-model";
import { ConcentrationPanel } from "./panels/ConcentrationPanel";
import { FillsPanel } from "./panels/FillsPanel";
import { GlancePanel } from "./panels/GlancePanel";
import { HistoryPanel } from "./panels/HistoryPanel";
import { HoursPanel } from "./panels/HoursPanel";
import { BuyPerFillPanel, FeesPerBoughtPanel } from "./panels/RatioPanels";
import { SizeSharesPanel } from "./panels/SizeSharesPanel";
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
  const half = ranksToHold(concentration(activity?.mostTraded.data?.rows ?? []), 0.5);
  return {
    perFill: "USDC bought over the fills of each day",
    fees: "Fees over the USDC bought, by day",
    concentration: half !== null ? `${half} markets make half of the contracts` : "Cumulative share of the most traded markets",
    sizeShares: "Share of fills against share of contracts",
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
  const view = usePanelView();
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
    if (!phone) return node;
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

  /**
   * A chart drawn from a block another panel reads too. When the block was not read, that panel's line says it once; in
   * Charts, where a table's panel is not shown, the chart says it itself.
   */
  const derived = (key: string, title: string, summaryText: string, block: Block<unknown> | undefined, name: string, retry: () => void, node: ReactNode, size: BoardPanel["size"] = "medium"): BoardPanel[] =>
    // A line takes a whole row: beside a chart it would be stretched to the chart's height.
    missing(block) && view !== "charts" ? [] : [{ key, kind: "chart", size: missing(block) ? "wide" : size, node: panel(title, summaryText, block, name, false, retry, node) }];

  const { refetch } = activity;
  const retryHistory = history.refetch;

  const glance: BoardPanel = {
    key: "glance",
    kind: "figures",
    node: activityFailed ? (
      failedLine("The HIP-4 activity could not be read", refetch)
    ) : missing(activity.data?.glance) ? (
      <MissingLine name="The glance figures" plural block={activity.data?.glance} onRetry={refetch} />
    ) : (
      <GlancePanel read={activity} />
    ),
  };
  const historyPanel: BoardPanel = {
    key: "history",
    kind: "chart",
    size: "wide",
    node: historyFailed ? failedLine("The HIP-4 days and hours could not be read", retryHistory) : panel("Activity history", summary.history, history.data?.days, "The history", false, retryHistory, <HistoryPanel read={history} />),
  };
  // The two ratios come from the days of the history: without them its line says it all.
  const ratios: BoardPanel[] =
    historyFailed || missing(history.data?.days)
      ? []
      : [
          { key: "per-fill", kind: "chart", node: panel("Buy notional per fill", summary.perFill, history.data?.days, "The history", false, retryHistory, <BuyPerFillPanel read={history} />) },
          { key: "fees-per-bought", kind: "chart", node: panel("Fees per $10,000 bought", summary.fees, history.data?.days, "The history", false, retryHistory, <FeesPerBoughtPanel read={history} />) },
        ];
  const where: BoardPanel[] = activityFailed ? [] : [{ key: "where", kind: "table", node: panel("Where the contracts are", summary.where, activity.data?.where, "Where the contracts are", false, refetch, <WherePanel read={activity} />) }];
  const traded: BoardPanel[] = activityFailed
    ? []
    : [{ key: "traded", kind: "table", node: panel("Most traded markets", summary.traded, activity.data?.mostTraded, "The most traded markets", true, refetch, <TradedPanel read={activity} />) }];
  const concentrationPanel = activityFailed
    ? []
    : derived("concentration", "Concentration of the traded markets", summary.concentration, activity.data?.mostTraded, "The concentration of the markets", refetch, <ConcentrationPanel read={activity} />);
  const hours: BoardPanel[] = historyFailed ? [] : [{ key: "hours", kind: "chart", size: missing(history.data?.hours) ? "wide" : "medium", node: panel("When in the day", summary.hours, history.data?.hours, "The hours of the day", true, retryHistory, <HoursPanel read={history} />) }];
  const sizes: BoardPanel[] = activityFailed ? [] : [{ key: "sizes", kind: "table", node: panel("Fill sizes", summary.sizes, activity.data?.sizes, "The fill sizes", true, refetch, <SizesPanel read={activity} />) }];
  const sizeSharesPanel = activityFailed
    ? []
    : derived("size-shares", "Fills against contracts", summary.sizeShares, activity.data?.sizes, "The shares by size", refetch, <SizeSharesPanel read={activity} />, "wide");

  const rows: BoardRow[] = [
    { panels: [glance] },
    { panels: [historyPanel] },
    { variant: "halves", panels: ratios },
    { panels: where },
    { panels: traded },
    { panels: concentrationPanel },
    { panels: hours },
    { panels: sizes },
    { panels: sizeSharesPanel },
    { panels: [{ key: "fills", kind: "table", node: panel("Latest fills", summary.fills, undefined, "The latest fills", true, refetch, <FillsPanel />) }] },
  ];

  return (
    <>
      <SectionHeader section={section} title="HIP-4" photo={PERPETUALS_PHOTO} activeHref="/hip4/activity" />
      <ScreenOnly>
        <PanelStack>
          <PanelBoard rows={rows} />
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

/** The page of `/hip4/activity`: the Activity tab of the HIP-4 section, in the view the server read from the address. */
export function Hip4ActivityPage({ initialView, initialShow }: { initialView: ViewMode; initialShow: PanelView }) {
  return (
    <ViewModeProvider initial={initialView} show={initialShow}>
      <ActivityBody />
    </ViewModeProvider>
  );
}
