"use client";

import type { ReactNode } from "react";
import { Faq } from "@/components/socle/Faq";
import { useReportReadTime } from "@/components/socle/page-chrome";
import { PERPETUALS_PHOTO } from "@/components/socle/photos/perpetuals";
import { PanelBoard, type BoardRow } from "@/components/socle/PanelBoard";
import { usePanelView } from "@/components/socle/PanelView";
import type { PanelView } from "@/components/socle/panel-view";
import { PanelStack } from "@/components/socle/PanelRow";
import { SectionHeader } from "@/components/socle/SectionHeader";
import { ReportOnly, ScreenOnly, ViewModeProvider } from "@/components/socle/ViewMode";
import type { ViewMode } from "@/components/socle/view-mode";
import { formatCount } from "@/lib/formatters/numberFormatting";
import { HL_SECTIONS, rebuiltGroup } from "@/lib/sidebar-config";
import { useHip4Overview, type Block, type Hip4Category, type Hip4Overview } from "@/services/hip4";
import { BlockLine } from "../../hip3/shared/BlockLine";
import { pctText } from "../../hip3/shared/labels";
import { useMinWidth } from "../../perpetuals/shared/useMinWidth";
import { PhoneFold, useIsPhone } from "../../perpetuals/shared/checkup/PhoneFold";
import { StatusLine } from "../../perpetuals/shared/checkup/StatusLine";
import { useReadState } from "../../perpetuals/shared/read";
import { ReportWaiting } from "../../perpetuals/shared/report-parts";
import { useTopOnViewSwitch } from "../../perpetuals/shared/useTopOnViewSwitch";
import { categoryText, contractsText } from "../shared/labels";
import { listedByCategory } from "./charts-model";
import { HIP4_FAQ } from "./faq";
import { newestReadAt, topCategory } from "./model";
import { ClosingPanel } from "./panels/ClosingPanel";
import { ListedPanel } from "./panels/ListedPanel";
import { MostTradedPanel } from "./panels/MostTradedPanel";
import { RibbonPanel } from "./panels/RibbonPanel";
import { ActivityDaysPanel, ClosingCollateralPanel, ClosingSchedulePanel } from "./panels/TabPanels";
import { WherePanel } from "./panels/WherePanel";
import { Hip4Report } from "./report/Hip4Report";

const HIP4 = HL_SECTIONS.find((section) => section.id === "hip4");

/** Two panels sit side by side from this width; under it each has the whole row. */
const PAIR_FROM = 1400;

/** The summary line a phone shows on a collapsed panel (one short line of figures). */
function summaries(data: Hip4Overview | null) {
  if (!data) return null;
  const traded = data.mostTraded.data?.byContracts.length ?? 0;
  const category = topCategory(data.byCategory);
  const closing = data.closingSoon.data?.rows.length ?? 0;
  const listed = data.byCategory.data ? listedByCategory(data.byCategory.data.rows) : null;
  const lead = listed?.verdict === "ok" ? listed.rows[0] : null;
  const g = data.glance.data;
  return {
    traded: traded > 0 && g?.contracts24h != null && g.top10Share !== null ? `Top 10 hold ${pctText(g.top10Share)} of ${contractsText(g.contracts24h)} contracts` : "The most traded markets",
    where: category && category.shareOfContracts !== null ? `${categoryText(category.category)} ${pctText(category.shareOfContracts)} of contracts` : "By category and by deployer",
    closing: g ? `${formatCount(g.closes.h24)} within 24 hours, next ${formatCount(closing)} listed` : "The next closing times",
    listed:
      lead && lead.contractsShare !== null
        ? `${categoryText(lead.id as Hip4Category)}: ${pctText(lead.marketsShare)} of markets, ${pctText(lead.contractsShare)} of contracts`
        : "Open markets against contracts traded",
  };
}

/**
 * The HIP-4 Overview. One read (`/hip4/overview`, every 60 s while mounted, a 304 when nothing changed) feeds its panels
 * and the Report, so the switches and the Screen / Report toggle never read again. The three charts brought from the
 * Activity and Markets tabs make the reads of those tabs while they are mounted (`panels/TabPanels.tsx`). A block the back
 * could not read is one line, never an empty box, and a failure of the whole read is one line with a Retry. On a phone the
 * ribbon comes first and every other panel is folded.
 */
function Hip4Body() {
  useTopOnViewSwitch();
  const phone = useIsPhone();
  const paired = useMinWidth(PAIR_FROM);
  const view = usePanelView();
  const hook = useHip4Overview();
  const read = useReadState(hook);
  const data = read.data;
  const summary = summaries(data);

  useReportReadTime(data ? newestReadAt(data) : null);
  const section = HIP4 ? rebuiltGroup(HIP4) : undefined;
  if (!section) return null;

  const retry = read.refetch;
  const lineOf = (block: Block<unknown> | undefined) => data !== null && block !== undefined && block.data === null;
  const failed = data === null && read.hasError && !read.isLoading;
  const glanceLine = lineOf(data?.glance);
  const tradedLine = lineOf(data?.mostTraded);
  // The "Where" panel holds two blocks: it is a line only when both are unreadable.
  const whereLine = lineOf(data?.byCategory) && lineOf(data?.byDeployer);
  const closingLine = lineOf(data?.closingSoon);

  const glanceNode = glanceLine ? <BlockLine name="The glance figures" block={data?.glance} onRetry={retry} /> : <RibbonPanel read={read} />;
  const tradedNode = tradedLine ? <BlockLine name="The most traded markets" block={data?.mostTraded} onRetry={retry} /> : <MostTradedPanel read={read} />;
  const whereNode = whereLine ? <BlockLine name="The markets by category and deployer" block={data?.byCategory} onRetry={retry} /> : <WherePanel read={read} />;
  // The chart reads the categories the Where panel reads. Unread, that panel says it; in Charts, where it is not shown, the chart does.
  const listedLine = lineOf(data?.byCategory);
  const listedNode = listedLine ? <BlockLine name="The markets by category" block={data?.byCategory} onRetry={retry} /> : <ListedPanel read={read} />;
  const closingNode = closingLine ? <BlockLine name="The closing times" block={data?.closingSoon} onRetry={retry} /> : <ClosingPanel read={read} />;

  /** A phone folds a panel under its summary; a line is shown as it is. */
  const folded = (title: string, summaryText: string, node: ReactNode, isLine: boolean) =>
    isLine ? node : (
      <PhoneFold title={title} summary={summaryText}>
        {node}
      </PhoneFold>
    );

  const traded = { key: "traded", kind: "table", node: folded("Most traded", summary?.traded ?? "The most traded markets", tradedNode, tradedLine) } as const;
  const where = { key: "where", kind: "table", node: folded("Where", summary?.where ?? "By category and by deployer", whereNode, whereLine) } as const;
  const closing = { key: "closing", kind: "table", node: folded("Closing soon", summary?.closing ?? "The next closing times", closingNode, closingLine) } as const;
  /** A chart of another tab: it reads for itself, so its fold's summary is in words only. */
  const brought = (key: string, title: string, summaryText: string, node: ReactNode) =>
    ({ key, kind: "chart", node: folded(title, summaryText, node, false) }) as const;
  const history = brought("history", "Activity history", "Fills, users and fees per UTC day", <ActivityDaysPanel />);
  const schedule = brought("schedule", "Closing schedule", "Live markets closing per day, by category", <ClosingSchedulePanel />);
  const collateral = brought("collateral", "Collateral by closing day", "USDC locked, by the day a market closes", <ClosingCollateralPanel />);
  // Where and Closing soon share a row on a wide screen, unless one of them is only a line.
  const sideBySide = !phone && paired && !whereLine && !closingLine;
  const rows: BoardRow[] = [
    { panels: [{ key: "glance", kind: "figures", node: glanceNode }] },
    { panels: [traded] },
    ...(sideBySide ? [{ variant: "halves", align: "start", panels: [where, closing] } as const] : [{ panels: [where] }, { panels: [closing] }]),
    { panels: listedLine && view !== "charts" ? [] : [{ key: "listed", kind: "chart", size: "wide", node: folded("Listed against traded", summary?.listed ?? "Open markets against contracts traded", listedNode, listedLine) }] },
    { panels: [{ ...history, size: "wide" }] },
    { variant: "halves", panels: [schedule, collateral] },
  ];

  return (
    <>
      <SectionHeader section={section} title="HIP-4" photo={PERPETUALS_PHOTO} activeHref="/hip4" />
      <ScreenOnly>
        <PanelStack>
          {failed ? (
            <StatusLine title="HIP-4 could not be read" action={{ label: "Retry", onClick: retry }}>
              The overview did not come back. It is asked again by itself.
            </StatusLine>
          ) : (
            <PanelBoard rows={rows} />
          )}
          <Faq items={HIP4_FAQ} />
        </PanelStack>
      </ScreenOnly>
      <ReportOnly>
        <PanelStack>{data ? <Hip4Report data={data} onRetry={retry} /> : <ReportWaiting failed={read.hasError && !read.isLoading} onRetry={retry} loadingText="Reading the figures" />}</PanelStack>
      </ReportOnly>
    </>
  );
}

/** The page of `/hip4`: the Overview tab of the HIP-4 section, in the view the server read from the address. */
export function Hip4OverviewPage({ initialView, initialShow }: { initialView: ViewMode; initialShow: PanelView }) {
  return (
    <ViewModeProvider initial={initialView} show={initialShow}>
      <Hip4Body />
    </ViewModeProvider>
  );
}
