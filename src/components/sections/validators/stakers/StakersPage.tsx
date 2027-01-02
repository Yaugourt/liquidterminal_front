"use client";

import type { ViewMode } from "@/components/socle/view-mode";
import type { PanelView } from "@/components/socle/panel-view";
import { usePanelView } from "@/components/socle/PanelView";
import { ViewModeProvider } from "@/components/socle/ViewMode";
import { useStakers } from "@/services/validators";
import { useReadState } from "../../perpetuals/shared/read";
import { PAGE } from "../shared/bits";
import { tierSplit } from "../shared/charts-model";
import { stakersFill } from "../shared/first-fill";
import { countText, plural } from "../shared/format";
import { panelOf } from "../shared/panel";
import { ValidatorsShell, type PanelRowEntry } from "../shared/ValidatorsShell";
import { STAKERS_FAQ } from "./faq";
import { AllPanel, BackingPanel, GlancePanel, ListPanel, NEAR_TITLE, NearPanel, SizePanel, SpreadPanel, TiersPanel } from "./panels";
import { StakersReport } from "./StakersReport";

const WAIT = "Loading";

function Content() {
  const hook = useStakers();
  const read = useReadState(hook);
  const view = usePanelView();
  const d = read.data;
  const list = d?.list.data ?? null;
  const backing = d?.backing.data ?? null;
  const all = d?.all.data ?? null;
  const tiers = d?.tiers.data?.rows ?? null;
  // The tiers are drawn only when every staker is counted: without that list the panel is a table alone.
  const tiersDrawn = d === null || (tiers !== null && tierSplit(tiers, all?.underLowestTier ?? null) !== null);
  const fill = stakersFill(d?.list, ["glance", "list", "backing", "tiers"]);
  const rows: PanelRowEntry[] = [
    { variant: "full", panels: [{ block: "glance", kind: "figures", title: "The largest stakers", summary: WAIT, node: <GlancePanel {...panelOf(read, d?.glance)} /> }] },
    { variant: "full", panels: [{ block: "list", kind: "table", size: "wide", title: "One by one", summary: list ? plural(list.rows.length, "address", "addresses") : WAIT, node: <ListPanel {...panelOf(read, d?.list)} /> }] },
    { variant: "full", panels: [{ block: "backing", kind: "mixed", size: "wide", title: "Who backs the validators", summary: backing ? `${countText(backing.overHalf)} of ${countText(backing.active)} over half from them` : WAIT, node: <BackingPanel {...panelOf(read, d?.backing)} /> }] },
    { variant: "full", panels: [{ block: "tiers", kind: tiersDrawn ? "mixed" : "table", size: "wide", title: "Staking tiers", summary: "Trading fee discount by stake", node: <TiersPanel {...panelOf(read, d?.tiers)} read={d?.glance.data?.scope.read ?? list?.scope.read ?? null} under={all?.underLowestTier ?? null} /> }] },
    { variant: "full", panels: [{ block: "sizes", kind: "mixed", size: "wide", title: NEAR_TITLE, summary: "Every staker, by the HYPE it delegates", node: <NearPanel {...panelOf(read, d?.sizes)} /> }] },
    // It draws two columns of the list. It also keeps Charts at three drawings when the list of every staker is not read.
    ...(view === "charts" ? [{ variant: "full" as const, panels: [{ block: "list", key: "size", kind: "chart" as const, size: "wide" as const, title: "Do the larger stakers use more validators?", summary: list ? "What each delegates, by validators used" : WAIT, node: <SizePanel {...panelOf(read, d?.list)} /> }] }] : []),
    {
      variant: "halves",
      panels: [
        { block: "list", key: "spread", kind: "chart", title: "Validators per address", summary: list ? "How many validators each uses" : WAIT, node: <SpreadPanel {...panelOf(read, d?.list)} /> },
        { block: "all", kind: "chart", title: "Every staker", summary: all ? plural(all.stakers, "address", "addresses") : WAIT, node: <AllPanel {...panelOf(read, d?.all)} /> },
      ],
    },
  ];
  return <ValidatorsShell read={read} notReady={hook.notReady} isOff={hook.isOff} href={PAGE.stakers} subject="The stakers" lead={fill.lead} silent={fill.silent} rows={rows} faq={STAKERS_FAQ} report={(data) => <StakersReport data={data} onRetry={read.refetch} />} />;
}

/** The Stakers tab of the Validators section, Screen and Report from one read. */
export function StakersPage({ initialView, initialShow }: { initialView: ViewMode; initialShow: PanelView }) {
  return (
    <ViewModeProvider initial={initialView} show={initialShow}>
      <Content />
    </ViewModeProvider>
  );
}
