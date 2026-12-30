"use client";

import type { ViewMode } from "@/components/socle/view-mode";
import type { PanelView } from "@/components/socle/panel-view";
import { ViewModeProvider } from "@/components/socle/ViewMode";
import { useStakers } from "@/services/validators";
import { useReadState } from "../../perpetuals/shared/read";
import { PAGE } from "../shared/bits";
import { countText, plural } from "../shared/format";
import { panelOf } from "../shared/panel";
import { ValidatorsShell, type PanelRowEntry } from "../shared/ValidatorsShell";
import { STAKERS_FAQ } from "./faq";
import { AllPanel, BackingPanel, GlancePanel, ListPanel, TiersPanel } from "./panels";
import { StakersReport } from "./StakersReport";

const WAIT = "Loading";

function Content() {
  const hook = useStakers();
  const read = useReadState(hook);
  const d = read.data;
  const list = d?.list.data ?? null;
  const backing = d?.backing.data ?? null;
  const all = d?.all.data ?? null;
  const rows: PanelRowEntry[] = [
    { variant: "full", panels: [{ block: "glance", kind: "figures", title: "The largest stakers", summary: WAIT, node: <GlancePanel {...panelOf(read, d?.glance)} /> }] },
    { variant: "full", panels: [{ block: "list", kind: "table", size: "wide", title: "One by one", summary: list ? plural(list.rows.length, "address", "addresses") : WAIT, node: <ListPanel {...panelOf(read, d?.list)} /> }] },
    { variant: "full", panels: [{ block: "backing", kind: "table", size: "wide", title: "Who backs the validators", summary: backing ? `${countText(backing.overHalf)} of ${countText(backing.active)} over half from them` : WAIT, node: <BackingPanel {...panelOf(read, d?.backing)} /> }] },
    {
      variant: "halves",
      panels: [
        { block: "tiers", kind: "table", size: "medium", title: "Staking tiers", summary: "Trading fee discount by stake", node: <TiersPanel {...panelOf(read, d?.tiers)} read={d?.glance.data?.scope.read ?? list?.scope.read ?? null} under={d?.all.data?.underLowestTier ?? null} /> },
        { block: "all", kind: "chart", title: "Every staker", summary: all ? plural(all.stakers, "address", "addresses") : WAIT, node: <AllPanel {...panelOf(read, d?.all)} /> },
      ],
    },
  ];
  return <ValidatorsShell read={read} notReady={hook.notReady} isOff={hook.isOff} href={PAGE.stakers} subject="The stakers" rows={rows} faq={STAKERS_FAQ} report={(data) => <StakersReport data={data} onRetry={read.refetch} />} />;
}

/** The Stakers tab of the Validators section, Screen and Report from one read. */
export function StakersPage({ initialView, initialShow }: { initialView: ViewMode; initialShow: PanelView }) {
  return (
    <ViewModeProvider initial={initialView} show={initialShow}>
      <Content />
    </ViewModeProvider>
  );
}
