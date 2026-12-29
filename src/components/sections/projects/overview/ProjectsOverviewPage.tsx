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
import { useProjectsOverview, type Block, type ProjectsOverview } from "@/services/projects";
import { BlockLine } from "../../hip3/shared/BlockLine";
import { useMinWidth } from "../../perpetuals/shared/useMinWidth";
import { PhoneFold, useIsPhone } from "../../perpetuals/shared/checkup/PhoneFold";
import { StatusLine } from "../../perpetuals/shared/checkup/StatusLine";
import { useReadState } from "../../perpetuals/shared/read";
import { ReportWaiting } from "../../perpetuals/shared/report-parts";
import { useTopOnViewSwitch } from "../../perpetuals/shared/useTopOnViewSwitch";
import { changeText } from "../../hip3/shared/labels";
import { dayText, projectsText } from "../shared/labels";
import { PROJECTS_FAQ } from "./faq";
import { newestReadAt } from "./model";
import { BatchesPanel } from "./panels/BatchesPanel";
import { ByValuePanel } from "./panels/ByValuePanel";
import { CategoriesPanel } from "./panels/CategoriesPanel";
import { GlancePanel } from "./panels/GlancePanel";
import { MovesPanel } from "./panels/MovesPanel";
import { ProjectsReport } from "./report/ProjectsReport";

const PROJECTS = HL_SECTIONS.find((section) => section.id === "projects");

/** Two panels sit side by side from this width; under it each has the whole row. */
const PAIR_FROM = 1180;

/** The one line a phone shows on a folded panel. */
function summaries(data: ProjectsOverview | null) {
  const cats = data?.byCategory.data;
  const batches = data?.batches.data;
  const index = data?.byValue.data;
  const moves = data?.moves.data;
  return {
    moves: moves ? `HYPE ${changeText(moves.hype.change)} in ${moves.days} days, ${projectsText(moves.rows.length)} compared` : "TVL against HYPE, 30 days",
    categories: cats && cats.rows[0] ? `${cats.rows[0].label} first, ${formatCount(cats.rows.length)} categories` : "Rows by category",
    batches: batches && batches.rows[0] ? `Last batch ${dayText(batches.rows[0].day)}, ${projectsText(batches.rows[0].added)}` : "Rows by creation day",
    byValue: index ? `Third-party index, ${formatCount(index.withTvl)} with a TVL` : "Third-party index",
  };
}

/**
 * The Projects Overview. One read (`/projects/overview`, every 5 minutes, a 304 when nothing changed) feeds every panel
 * and the Report. A block the back could not read is one line, never an empty box; a failure of the whole read is one
 * line with a Retry. On a phone the ribbon comes first and every other panel is folded under its one-line summary.
 */
function ProjectsBody() {
  useTopOnViewSwitch();
  const phone = useIsPhone();
  const paired = useMinWidth(PAIR_FROM);
  const hook = useProjectsOverview();
  const read = useReadState(hook);
  const data = read.data;
  const summary = summaries(data);

  useReportReadTime(data ? newestReadAt(data) : null);
  const section = PROJECTS ? rebuiltGroup(PROJECTS) : undefined;
  if (!section) return null;

  const retry = read.refetch;
  const lineOf = (block: Block<unknown> | undefined) => data !== null && block !== undefined && block.data === null;
  const failed = data === null && read.hasError && !read.isLoading;
  const glanceLine = lineOf(data?.glance);
  const categoriesLine = lineOf(data?.byCategory);
  const batchesLine = lineOf(data?.batches);
  const valueLine = lineOf(data?.byValue);
  const movesLine = lineOf(data?.moves);

  const glanceNode = glanceLine ? <BlockLine name="The directory figures" block={data?.glance} onRetry={retry} /> : <GlancePanel read={read} />;
  const categoriesNode = categoriesLine ? <BlockLine name="The categories" block={data?.byCategory} onRetry={retry} /> : <CategoriesPanel read={read} />;
  const batchesNode = batchesLine ? <BlockLine name="The creation days" block={data?.batches} onRetry={retry} /> : <BatchesPanel read={read} />;
  const valueNode = valueLine ? <BlockLine name="The third-party index" block={data?.byValue} onRetry={retry} /> : <ByValuePanel read={read} />;
  const movesNode = movesLine ? <BlockLine name="The 30 day changes" block={data?.moves} onRetry={retry} /> : <MovesPanel read={read} />;

  const folded = (title: string, summaryText: string, node: ReactNode, isLine: boolean) =>
    isLine ? node : (
      <PhoneFold title={title} summary={summaryText}>
        {node}
      </PhoneFold>
    );
  const alone = (node: ReactNode, isLine: boolean) => (isLine ? node : <PanelRow variant="full">{node}</PanelRow>);

  return (
    <>
      <SectionHeader section={section} title="Projects" photo={PERPETUALS_PHOTO} activeHref="/projects" />
      <ScreenOnly>
        <PanelStack>
          {failed ? (
            <StatusLine title="Projects could not be read" action={{ label: "Retry", onClick: retry }}>
              The overview did not come back. It is asked again by itself.
            </StatusLine>
          ) : (
            <>
              {alone(glanceNode, glanceLine)}
              {phone ? (
                <>
                  {folded("Did deposits move, or only HYPE's price?", summary.moves, movesNode, movesLine)}
                  {folded("By value deposited", summary.byValue, valueNode, valueLine)}
                  {folded("Projects by category", summary.categories, categoriesNode, categoriesLine)}
                  {folded("Added to the directory", summary.batches, batchesNode, batchesLine)}
                </>
              ) : (
                <>
                  {alone(movesNode, movesLine)}
                  {alone(categoriesNode, categoriesLine)}
                  {valueLine || batchesLine || !paired ? (
                    <>
                      {alone(valueNode, valueLine)}
                      {alone(batchesNode, batchesLine)}
                    </>
                  ) : (
                    <PanelRow variant="halves" className="items-start">
                      {valueNode}
                      {batchesNode}
                    </PanelRow>
                  )}
                </>
              )}
            </>
          )}
          <Faq items={PROJECTS_FAQ} />
        </PanelStack>
      </ScreenOnly>
      <ReportOnly>
        <PanelStack>{data ? <ProjectsReport data={data} onRetry={retry} /> : <ReportWaiting failed={read.hasError && !read.isLoading} onRetry={retry} loadingText="Reading the figures" />}</PanelStack>
      </ReportOnly>
    </>
  );
}

/** The page of `/projects`: the Overview tab of the Projects section, in a view mode the server read from the address. */
export function ProjectsOverviewPage({ initialView }: { initialView: ViewMode }) {
  return (
    <ViewModeProvider initial={initialView}>
      <ProjectsBody />
    </ViewModeProvider>
  );
}
