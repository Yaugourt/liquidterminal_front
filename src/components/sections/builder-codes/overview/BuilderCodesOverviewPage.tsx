"use client";

import type { ReactNode } from "react";
import { Faq } from "@/components/socle/Faq";
import { useReportReadTime } from "@/components/socle/page-chrome";
import { PERPETUALS_PHOTO } from "@/components/socle/photos/perpetuals";
import { PanelRow, PanelStack } from "@/components/socle/PanelRow";
import { SectionHeader } from "@/components/socle/SectionHeader";
import { ReportOnly, ScreenOnly, ViewModeProvider } from "@/components/socle/ViewMode";
import type { ViewMode } from "@/components/socle/view-mode";
import { HL_SECTIONS, rebuiltGroup } from "@/lib/sidebar-config";
import { useBuilderCodesOverview, type Block, type BuilderCodesOverview } from "@/services/builder-codes";
import { BlockLine } from "../../hip3/shared/BlockLine";
import { pctText } from "../../hip3/shared/labels";
import { useMinWidth } from "../../perpetuals/shared/useMinWidth";
import { PhoneFold, useIsPhone } from "../../perpetuals/shared/checkup/PhoneFold";
import { StatusLine } from "../../perpetuals/shared/checkup/StatusLine";
import { useReadState } from "../../perpetuals/shared/read";
import { ReportWaiting } from "../../perpetuals/shared/report-parts";
import { useTopOnViewSwitch } from "../../perpetuals/shared/useTopOnViewSwitch";
import { builderLabel } from "../shared/BuilderCell";
import { usdText } from "../shared/labels";
import { BUILDER_CODES_FAQ } from "./faq";
import { newestReadAt } from "./model";
import { ActivityPanel } from "./panels/ActivityPanel";
import { ConcentrationPanel } from "./panels/ConcentrationPanel";
import { FeeSplitPanel } from "./panels/FeeSplitPanel";
import { TopBuildersPanel } from "./panels/TopBuildersPanel";
import { WindowsPanel } from "./panels/WindowsPanel";
import { BuilderCodesReport } from "./report/BuilderCodesReport";

const SECTION = HL_SECTIONS.find((section) => section.id === "builder-codes");

/** Two panels sit side by side from this width; under it each has the whole row. */
const PAIR_FROM = 1400;

/** The one line a phone shows on a folded panel. */
function summaries(data: BuilderCodesOverview | null) {
  const month = data?.windows.data?.rows.find((row) => row.window === "30d") ?? null;
  const first = data?.topBuilders.data?.builderFees?.rows[0] ?? null;
  const top10 = data?.concentration.data?.volume?.tiers.find((tier) => tier.top === 10)?.share.value ?? null;
  const split = data?.feeSplit.data?.rows.find((row) => row.window === "24h")?.builderShare.value ?? null;
  return {
    windows: month ? `${usdText(month.builderFees)} in builder fees over 30 days` : "1 hour, 7 days, 30 days",
    top: first ? `Most fees in 24h: ${builderLabel(first)}` : "The largest builders, 24h",
    concentration: top10 !== null ? `Top 10 hold ${pctText(top10)} of 30 day volume` : "Share held by the largest builders",
    split: split !== null ? `Builder share of fees, 24h: ${pctText(split)}` : "Builder and protocol fees",
  };
}

/**
 * The Builder codes Overview. One read (`/builder-codes/overview`, every 60 s while mounted) feeds every panel and the
 * Report. A block that could not be read is one line, never an empty box; a failure of the whole read is one line with a
 * Retry. On a phone the ribbon comes first and every other panel is folded under its summary.
 */
function BuilderCodesBody() {
  useTopOnViewSwitch();
  const phone = useIsPhone();
  const paired = useMinWidth(PAIR_FROM);
  const hook = useBuilderCodesOverview();
  const read = useReadState(hook);
  const data = read.data;
  const summary = summaries(data);

  useReportReadTime(data ? newestReadAt(data) : null);
  const section = SECTION ? rebuiltGroup(SECTION) : undefined;
  if (!section) return null;

  const retry = read.refetch;
  const lineOf = (block: Block<unknown> | undefined) => data !== null && block !== undefined && block.data === null;
  const failed = data === null && read.hasError && !read.isLoading;
  const lines = {
    activity: lineOf(data?.activity),
    windows: lineOf(data?.windows),
    top: lineOf(data?.topBuilders),
    concentration: lineOf(data?.concentration),
    split: lineOf(data?.feeSplit),
  };
  const nodes = {
    activity: lines.activity ? <BlockLine name="The 24 hour figures" block={data?.activity} onRetry={retry} /> : <ActivityPanel read={read} />,
    windows: lines.windows ? <BlockLine name="The rolling windows" block={data?.windows} onRetry={retry} /> : <WindowsPanel read={read} />,
    top: lines.top ? <BlockLine name="The largest builders" block={data?.topBuilders} onRetry={retry} /> : <TopBuildersPanel read={read} />,
    concentration: lines.concentration ? <BlockLine name="The concentration" block={data?.concentration} onRetry={retry} /> : <ConcentrationPanel read={read} />,
    split: lines.split ? <BlockLine name="The fee split" block={data?.feeSplit} onRetry={retry} /> : <FeeSplitPanel read={read} />,
  };

  const folded = (title: string, summaryText: string, node: ReactNode, isLine: boolean) =>
    isLine ? node : (
      <PhoneFold title={title} summary={summaryText}>
        {node}
      </PhoneFold>
    );
  const alone = (node: ReactNode, isLine: boolean) => (isLine ? node : <PanelRow variant="full">{node}</PanelRow>);

  return (
    <>
      <SectionHeader section={section} title="Builder codes" photo={PERPETUALS_PHOTO} activeHref="/builder-codes" />
      <ScreenOnly>
        <PanelStack>
          {failed ? (
            <StatusLine title="Builder codes could not be read" action={{ label: "Retry", onClick: retry }}>
              The overview did not come back. It is asked again by itself.
            </StatusLine>
          ) : (
            <>
              {alone(nodes.activity, lines.activity)}
              {phone ? (
                <>
                  {folded("Windows", summary.windows, nodes.windows, lines.windows)}
                  {folded("Top builders", summary.top, nodes.top, lines.top)}
                  {folded("Concentration", summary.concentration, nodes.concentration, lines.concentration)}
                  {folded("Fee split", summary.split, nodes.split, lines.split)}
                </>
              ) : (
                <>
                  {alone(nodes.windows, lines.windows)}
                  {alone(nodes.top, lines.top)}
                  {lines.concentration || lines.split || !paired ? (
                    <>
                      {alone(nodes.concentration, lines.concentration)}
                      {alone(nodes.split, lines.split)}
                    </>
                  ) : (
                    <PanelRow variant="halves" className="items-start">
                      {nodes.concentration}
                      {nodes.split}
                    </PanelRow>
                  )}
                </>
              )}
            </>
          )}
          <Faq items={BUILDER_CODES_FAQ} />
        </PanelStack>
      </ScreenOnly>
      <ReportOnly>
        <PanelStack>{data ? <BuilderCodesReport data={data} onRetry={retry} /> : <ReportWaiting failed={read.hasError && !read.isLoading} onRetry={retry} loadingText="Reading the figures" />}</PanelStack>
      </ReportOnly>
    </>
  );
}

/** The page of `/builder-codes`: the Overview tab of the Builder codes section, in a view mode the server read from the address. */
export function BuilderCodesOverviewPage({ initialView }: { initialView: ViewMode }) {
  return (
    <ViewModeProvider initial={initialView}>
      <BuilderCodesBody />
    </ViewModeProvider>
  );
}
