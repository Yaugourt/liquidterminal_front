"use client";

import type { ReactNode } from "react";
import { Faq } from "@/components/socle/Faq";
import { useReportReadTime } from "@/components/socle/page-chrome";
import { PERPETUALS_PHOTO } from "@/components/socle/photos/perpetuals";
import { PanelRow, PanelStack } from "@/components/socle/PanelRow";
import { SectionHeader } from "@/components/socle/SectionHeader";
import { ReportOnly, ScreenOnly, ViewModeProvider } from "@/components/socle/ViewMode";
import type { ViewMode } from "@/components/socle/view-mode";
import { formatCount } from "@/lib/formatters/numberFormatting";
import { HL_SECTIONS, rebuiltGroup } from "@/lib/sidebar-config";
import { useHip4Overview, type Block, type Hip4Overview } from "@/services/hip4";
import { HIP4_ODDS_REASON, useHip4OddsMoves } from "@/services/hip4/odds-moves";
import { BlockLine } from "../../hip3/shared/BlockLine";
import { pctText } from "../../hip3/shared/labels";
import { useMinWidth } from "../../perpetuals/shared/useMinWidth";
import { PhoneFold, useIsPhone } from "../../perpetuals/shared/checkup/PhoneFold";
import { StatusLine } from "../../perpetuals/shared/checkup/StatusLine";
import { useReadState } from "../../perpetuals/shared/read";
import { ReportWaiting } from "../../perpetuals/shared/report-parts";
import { useTopOnViewSwitch } from "../../perpetuals/shared/useTopOnViewSwitch";
import { categoryText, contractsText } from "../shared/labels";
import { hip4Faq } from "./faq";
import { newestReadAt, topCategory } from "./model";
import { oddsSummary } from "./odds-model";
import { ClosingPanel } from "./panels/ClosingPanel";
import { MostTradedPanel } from "./panels/MostTradedPanel";
import { OddsPanel } from "./panels/OddsPanel";
import { RibbonPanel } from "./panels/RibbonPanel";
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
  const g = data.glance.data;
  return {
    traded: traded > 0 && g?.contracts24h != null && g.top10Share !== null ? `Top 10 hold ${pctText(g.top10Share)} of ${contractsText(g.contracts24h)} contracts` : "The most traded markets",
    where: category && category.shareOfContracts !== null ? `${categoryText(category.category)} ${pctText(category.shareOfContracts)} of contracts` : "By category and by deployer",
    closing: g ? `${formatCount(g.closes.h24)} within 24 hours, next ${formatCount(closing)} listed` : "The next closing times",
  };
}

/**
 * The HIP-4 Overview. One read (`/hip4/overview`, every 60 s while mounted, a 304 when nothing changed) feeds every panel
 * and the Report, so the switches and the Screen / Report toggle never read again. The odds that moved have their own
 * read, every 10 minutes, and are not drawn with a back that has no such route. A block the back could not read is one
 * line, never an empty box, and a failure of the whole read is one line with a Retry. On a phone the ribbon comes first
 * and every other panel is folded.
 */
function Hip4Body() {
  useTopOnViewSwitch();
  const phone = useIsPhone();
  const paired = useMinWidth(PAIR_FROM);
  const hook = useHip4Overview();
  const read = useReadState(hook);
  const oddsRead = useReadState(useHip4OddsMoves());
  const oddsBlock = oddsRead.data?.block;
  const hasOdds = oddsBlock !== null;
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
  const oddsNode = <OddsPanel read={oddsRead} />;
  const oddsText = oddsSummary(oddsBlock?.data ?? null, oddsBlock?.reasons[0] === HIP4_ODDS_REASON.OFF);
  const whereNode = whereLine ? <BlockLine name="The markets by category and deployer" block={data?.byCategory} onRetry={retry} /> : <WherePanel read={read} />;
  const closingNode = closingLine ? <BlockLine name="The closing times" block={data?.closingSoon} onRetry={retry} /> : <ClosingPanel read={read} />;

  /** A phone folds a panel under its summary; a line is shown as it is. */
  const folded = (title: string, summaryText: string, node: ReactNode, isLine: boolean) =>
    isLine ? node : (
      <PhoneFold title={title} summary={summaryText}>
        {node}
      </PhoneFold>
    );
  /** A panel alone on its row. A line already spans the page, so it is not wrapped. */
  const alone = (node: ReactNode, isLine: boolean) => (isLine ? node : <PanelRow variant="full">{node}</PanelRow>);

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
            <>
              {alone(glanceNode, glanceLine)}
              {phone ? (
                <>
                  {folded("Most traded", summary?.traded ?? "The most traded markets", tradedNode, tradedLine)}
                  {hasOdds && folded("Whose odds moved", oddsText, oddsNode, false)}
                  {folded("Where", summary?.where ?? "By category and by deployer", whereNode, whereLine)}
                  {folded("Closing soon", summary?.closing ?? "The next closing times", closingNode, closingLine)}
                </>
              ) : (
                <>
                  {alone(tradedNode, tradedLine)}
                  {hasOdds && alone(oddsNode, false)}
                  {whereLine || closingLine || !paired ? (
                    <>
                      {alone(whereNode, whereLine)}
                      {alone(closingNode, closingLine)}
                    </>
                  ) : (
                    <PanelRow variant="halves" className="items-start">
                      {whereNode}
                      {closingNode}
                    </PanelRow>
                  )}
                </>
              )}
            </>
          )}
          <Faq items={hip4Faq(Object.values(oddsBlock?.data?.windows ?? {}).some((window) => window.lines.length > 0))} />
        </PanelStack>
      </ScreenOnly>
      <ReportOnly>
        <PanelStack>{data ? <Hip4Report data={data} odds={oddsBlock ?? null} onRetry={retry} /> : <ReportWaiting failed={read.hasError && !read.isLoading} onRetry={retry} loadingText="Reading the figures" />}</PanelStack>
      </ReportOnly>
    </>
  );
}

/** The page of `/hip4`: the Overview tab of the HIP-4 section, in a view mode the server read from the address. */
export function Hip4OverviewPage({ initialView }: { initialView: ViewMode }) {
  return (
    <ViewModeProvider initial={initialView}>
      <Hip4Body />
    </ViewModeProvider>
  );
}
