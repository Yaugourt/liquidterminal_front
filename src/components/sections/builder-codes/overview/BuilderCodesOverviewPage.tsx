"use client";

import { Faq } from "@/components/socle/Faq";
import { useReportReadTime } from "@/components/socle/page-chrome";
import { PERPETUALS_PHOTO } from "@/components/socle/photos/perpetuals";
import { PanelBoard, type BoardPanel, type BoardRow } from "@/components/socle/PanelBoard";
import type { PanelView } from "@/components/socle/panel-view";
import { PanelStack } from "@/components/socle/PanelRow";
import { usePanelView } from "@/components/socle/PanelView";
import { PhoneFold } from "@/components/socle/PhoneFold";
import { SectionHeader } from "@/components/socle/SectionHeader";
import { ReportOnly, ScreenOnly, ViewModeProvider } from "@/components/socle/ViewMode";
import type { ViewMode } from "@/components/socle/view-mode";
import { HL_SECTIONS, rebuiltGroup } from "@/lib/sidebar-config";
import { useBuilderCodesOverview, type Block, type BuilderCodesOverview, type BuilderCodesTopBuilders } from "@/services/builder-codes";
import { BlockLine } from "../../hip3/shared/BlockLine";
import { pctText } from "../../hip3/shared/labels";
import { StatusLine } from "../../perpetuals/shared/checkup/StatusLine";
import { useReadState } from "../../perpetuals/shared/read";
import { ReportWaiting } from "../../perpetuals/shared/report-parts";
import { useBlockPanel } from "../../perpetuals/shared/useBlockPanel";
import { useTopOnViewSwitch } from "../../perpetuals/shared/useTopOnViewSwitch";
import { builderLabel } from "../shared/BuilderCell";
import { CostPanel } from "../shared/CostPanel";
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

const COST_TITLE = "What part of my fees goes to the app?";
const EXPECTED = ["hypedexer"] as const;
const ofTop = (answer: BuilderCodesOverview) => answer.topBuilders;
const noTopByFees = (answer: BuilderCodesTopBuilders) => !answer.builderFees?.rows.length;

/** The one line a phone shows on a folded panel. */
function summaries(data: BuilderCodesOverview | null) {
  const month = data?.windows.data?.rows.find((row) => row.window === "30d") ?? null;
  const first = data?.topBuilders.data?.builderFees?.rows[0] ?? null;
  const top10 = data?.concentration.data?.builderFees?.tiers.find((tier) => tier.top === 10)?.share.value ?? null;
  const split = data?.feeSplit.data?.rows.find((row) => row.window === "24h")?.builderShare.value ?? null;
  return {
    windows: month ? `${usdText(month.builderFees)} in builder fees over 30 days` : "1 hour, 7 days, 30 days",
    top: first ? `Most fees in 24h: ${builderLabel(first)}` : "The largest builders, 24h",
    concentration: top10 !== null ? `Top 10 hold ${pctText(top10)} of 30 day builder fees` : "Share held by the largest builders",
    split: split !== null ? `Builder share of fees, 24h: ${pctText(split)}` : "Builder and protocol fees",
  };
}

/**
 * The Builder codes Overview. One read (`/builder-codes/overview`, every 60 s while mounted) feeds every panel and the
 * Report. A block that could not be read is one line, never an empty box; a failure of the whole read is one line with a
 * Retry. The panels are laid out by the kit in the three views (all, charts only, tables only). On a phone the ribbon
 * comes first and every other panel is folded under its summary.
 */
function BuilderCodesBody() {
  useTopOnViewSwitch();
  const tables = usePanelView() === "tables";
  const hook = useBuilderCodesOverview();
  const read = useReadState(hook);
  const data = read.data;
  const summary = summaries(data);
  const cost = useBlockPanel(read, ofTop, { expected: EXPECTED, isEmpty: noTopByFees });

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
  // A block that was not read is one line in every view, never a panel in one and nothing in the others.
  const part = (key: string, line: boolean, name: string, block: Block<unknown> | undefined, panel: BoardPanel): BoardPanel => (line ? { key, kind: "mixed", size: panel.size, node: <BlockLine name={name} block={block} onRetry={retry} /> } : panel);
  const activity = part("activity", lines.activity, "The 24 hour figures", data?.activity, { key: "activity", kind: "figures", node: <ActivityPanel read={read} /> });
  const windows = part("windows", lines.windows, "The rolling windows", data?.windows, { key: "windows", kind: "table", node: <PhoneFold title="Windows" summary={summary.windows}><WindowsPanel read={read} /></PhoneFold> });
  const split = part("split", lines.split, "The fee split", data?.feeSplit, { key: "split", kind: "mixed", size: "medium", node: <PhoneFold title="Fee split" summary={summary.split}><FeeSplitPanel read={read} /></PhoneFold> });
  // Its bars read well at half a page, its eight columns need the whole of it.
  const top = part("top", lines.top, "The largest builders", data?.topBuilders, { key: "top", kind: "mixed", size: tables ? "wide" : "medium", node: <PhoneFold title="Top builders" summary={summary.top}><TopBuildersPanel read={read} /></PhoneFold> });
  const concentration = part("concentration", lines.concentration, "The concentration", data?.concentration, { key: "concentration", kind: "mixed", size: "medium", node: <PhoneFold title="How many apps make most of the money?" summary={summary.concentration}><ConcentrationPanel read={read} /></PhoneFold> });
  const costs: BoardPanel[] = lines.top
    ? []
    : [{ key: "cost", kind: "chart", node: <PhoneFold title={COST_TITLE} summary="The app's fee and the rest, in basis points"><CostPanel id="builder-codes-cost" rows={data?.topBuilders.data?.builderFees?.rows ?? []} population="10 largest, 24 hours" rankedBy="builder fees" state={cost} /></PhoneFold> }];
  const rows: BoardRow[] = tables
    ? [{ panels: [activity] }, { panels: [windows] }, { panels: [top] }, { variant: "halves", panels: [split, concentration] }]
    : [{ panels: [activity] }, { variant: "main-side", panels: [windows, split] }, { panels: [top] }, { variant: "halves", panels: [...costs, concentration] }];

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
            <PanelBoard rows={rows} />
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
export function BuilderCodesOverviewPage({ initialView, initialShow }: { initialView: ViewMode; initialShow: PanelView }) {
  return (
    <ViewModeProvider initial={initialView} show={initialShow}>
      <BuilderCodesBody />
    </ViewModeProvider>
  );
}
