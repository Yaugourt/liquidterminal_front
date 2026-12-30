"use client";

import { Faq } from "@/components/socle/Faq";
import { useReportReadTime } from "@/components/socle/page-chrome";
import { PERPETUALS_PHOTO } from "@/components/socle/photos/perpetuals";
import { PanelBoard, type BoardPanel, type BoardRow } from "@/components/socle/PanelBoard";
import type { PanelView } from "@/components/socle/panel-view";
import { PanelStack } from "@/components/socle/PanelRow";
import { PhoneFold } from "@/components/socle/PhoneFold";
import { SectionHeader } from "@/components/socle/SectionHeader";
import { ReportOnly, ScreenOnly, ViewModeProvider } from "@/components/socle/ViewMode";
import type { ViewMode } from "@/components/socle/view-mode";
import { formatCount } from "@/lib/formatters/numberFormatting";
import { HL_SECTIONS, rebuiltGroup } from "@/lib/sidebar-config";
import { PROJECTS_REASON, useProjectsOverview, type Block, type ProjectsOverview } from "@/services/projects";
import { BlockLine } from "../../hip3/shared/BlockLine";
import { StatusLine } from "../../perpetuals/shared/checkup/StatusLine";
import { useReadState } from "../../perpetuals/shared/read";
import { ReportWaiting } from "../../perpetuals/shared/report-parts";
import { usePanelView } from "@/components/socle/PanelView";
import { useTopOnViewSwitch } from "../../perpetuals/shared/useTopOnViewSwitch";
import { changeText } from "../../hip3/shared/labels";
import { dayText, projectsText } from "../shared/labels";
import { PROJECTS_FAQ } from "./faq";
import { weekCount } from "./figures";
import { newestReadAt } from "./model";
import { BatchesPanel } from "./panels/BatchesPanel";
import { ByValuePanel } from "./panels/ByValuePanel";
import { CategoriesPanel } from "./panels/CategoriesPanel";
import { EARNERS_TITLE, EarnersPanel } from "./panels/EarnersPanel";
import { GAINERS_TITLE, GainersPanel } from "./panels/GainersPanel";
import { GlancePanel } from "./panels/GlancePanel";
import { MovesPanel } from "./panels/MovesPanel";
import { PEAKS_TITLE, PeaksPanel } from "./panels/PeaksPanel";
import { ProjectsReport } from "./report/ProjectsReport";

const PROJECTS = HL_SECTIONS.find((section) => section.id === "projects");

/** The one line a phone shows on a folded panel. */
function summaries(data: ProjectsOverview | null) {
  const cats = data?.byCategory.data;
  const batches = data?.batches.data;
  const index = data?.byValue.data;
  const moves = data?.moves.data;
  const history = data?.history.data;
  const week = history && history.weekDays.length > 1 ? weekCount(history.weeks, history.weekDays.length - 2) : null;
  return {
    gainers: week ? `${formatCount(week.up)} of ${formatCount(week.read)} gained last week, counted in HYPE` : "Week by week, counted in HYPE",
    moves: moves ? `HYPE ${changeText(moves.hype.change)} in ${moves.days} days, ${projectsText(moves.rows.length)} compared` : "TVL against HYPE, 30 days",
    categories: cats && cats.rows[0] ? `${cats.rows[0].label} first, ${formatCount(cats.rows.length)} categories` : "Rows by category",
    batches: batches && batches.rows[0] ? `Last batch ${dayText(batches.rows[0].day)}, ${projectsText(batches.rows[0].added)}` : "Rows by creation day",
    byValue: index ? `Third-party index, ${formatCount(index.withTvl)} with a TVL` : "Third-party index",
  };
}

/**
 * The Projects Overview. One read (`/projects/overview`, every 5 minutes, a 304 when nothing changed) feeds every panel
 * and the Report. A block the back could not read is one line, never an empty box; a failure of the whole read is one
 * line with a Retry. On a phone the ribbon comes first and every other panel is folded under its one-line summary. The
 * page has the three views: `PanelBoard` lays its panels out again in Charts and in Tables.
 */
function ProjectsBody() {
  useTopOnViewSwitch();
  const tables = usePanelView() === "tables";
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
  // A block that was not read is one line in every view, never a panel in one and nothing in the others.
  const part = (name: string, block: Block<unknown> | undefined, panel: BoardPanel): BoardPanel => (lineOf(block) ? { ...panel, kind: "mixed", node: <BlockLine name={name} block={block} onRetry={retry} /> } : panel);
  const glance = part("The directory figures", data?.glance, { key: "glance", kind: "figures", node: <GlancePanel read={read} /> });
  const moves = part("The 30 day changes", data?.moves, { key: "moves", kind: "mixed", size: "wide", node: <PhoneFold title="Did deposits move, or only HYPE's price?" summary={summary.moves}><MovesPanel read={read} /></PhoneFold> });
  // Every linked project in Tables: a long list beside a short one would leave half a page empty.
  const byValue = part("The third-party index", data?.byValue, { key: "by-value", kind: "mixed", size: tables ? "wide" : "medium", node: <PhoneFold title="By value deposited" summary={summary.byValue}><ByValuePanel read={read} /></PhoneFold> });
  const batches = part("The creation days", data?.batches, { key: "batches", kind: "table", size: "medium", node: <PhoneFold title="Added to the directory" summary={summary.batches}><BatchesPanel read={read} /></PhoneFold> });
  const categories = part("The categories", data?.byCategory, { key: "categories", kind: "mixed", size: "medium", node: <PhoneFold title="Projects by category" summary={summary.categories}><CategoriesPanel read={read} /></PhoneFold> });
  // The index line above says it once: a chart of its figures has nothing to add.
  const earners: BoardPanel[] = lineOf(data?.byValue) ? [] : [{ key: "earners", kind: "chart", node: <PhoneFold title={EARNERS_TITLE} summary="Fees of a day per $1M deposited"><EarnersPanel read={read} /></PhoneFold> }];

  // The stored days: three states of their own. Not in the answer (an older back): nothing. None stored yet: said once.
  const history = data?.history;
  const noHistory = lineOf(history);
  const hidden = noHistory && history?.reasons.length === 0;
  const historyLine: BoardRow[] = !noHistory || hidden
    ? []
    : [{ panels: [{ key: "history", kind: "chart", size: "wide", node: history?.reasons[0] === PROJECTS_REASON.historyNoDays ? <StatusLine title="The value of each day is not collected yet">Two charts read it: the best day of each project, and its weeks. They come once the first days are stored.</StatusLine> : <BlockLine name="The value of each day" block={history} onRetry={retry} /> }] }];
  const gainers: BoardRow[] = noHistory ? [] : [{ panels: [{ key: "gainers", kind: "chart", size: "wide", node: <PhoneFold title={GAINERS_TITLE} summary={summary.gainers}><GainersPanel read={read} /></PhoneFold> }] }];
  const peaks: BoardPanel[] = noHistory ? [] : [{ key: "peaks", kind: "chart", node: <PhoneFold title={PEAKS_TITLE} summary="TVL now against its best stored day"><PeaksPanel read={read} /></PhoneFold> }];
  const rows: BoardRow[] = [
    { panels: [glance] },
    { panels: [moves] },
    ...gainers,
    ...historyLine,
    { variant: "halves", panels: [...earners, ...peaks, byValue, batches] },
    { panels: [categories] },
  ];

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
            <PanelBoard rows={rows} />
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
export function ProjectsOverviewPage({ initialView, initialShow }: { initialView: ViewMode; initialShow: PanelView }) {
  return (
    <ViewModeProvider initial={initialView} show={initialShow}>
      <ProjectsBody />
    </ViewModeProvider>
  );
}
