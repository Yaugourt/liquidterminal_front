"use client";

import type { ViewMode } from "@/components/socle/view-mode";
import type { PanelView } from "@/components/socle/panel-view";
import { usePanelView } from "@/components/socle/PanelView";
import { ViewModeProvider } from "@/components/socle/ViewMode";
import { useValidatorsOverview } from "@/services/validators";
import { useReadState } from "../../perpetuals/shared/read";
import { nameText, PAGE } from "../shared/bits";
import { ENOUGH_DAYS } from "../shared/days";
import { stakersFill } from "../shared/first-fill";
import { countText, hypeWords, pctText, plural } from "../shared/format";
import { daysSource, MIXED_SOURCE, panelOf } from "../shared/panel";
import { ValidatorsShell, type PanelRowEntry } from "../shared/ValidatorsShell";
import { OVERVIEW_FAQ } from "./faq";
import { FlowNetPanel } from "./FlowNetPanel";
import { OverviewReport } from "./OverviewReport";
import { ConcentrationDaysPanel, ConcentrationPanel, GlancePanel, HistoryPanel, isNotStarted, KnownPanel, LargestPanel, OutsidePanel, QueuePanel } from "./panels";

const WAIT = "Loading";

function Content() {
  const hook = useValidatorsOverview();
  const read = useReadState(hook);
  const view = usePanelView();
  const d = read.data;
  const first = d?.largest.data?.rows[0];
  const third = d?.concentration.data?.thresholds.find((row) => row.over === "third");
  const known = d?.known.data ?? null;
  const queue = d?.queue.data ?? null;
  const outside = d?.outside.data ?? null;
  const history = d?.history.data ?? null;
  const spread = d?.concentrationByDay.data ?? null;
  const spreadNow = spread?.points[spread.points.length - 1];
  const fill = stakersFill(d?.known, ["known"]);
  const rows: PanelRowEntry[] = [
    { variant: "full", panels: [{ block: "glance", kind: "figures", title: "Staking at a glance", summary: WAIT, node: <GlancePanel {...panelOf(read, d?.glance)} /> }] },
    { variant: "full", panels: [{ block: "largest", kind: "mixed", size: "wide", title: "Stake by validator", summary: first ? `Largest: ${nameText(first.validator)}, ${pctText(first.share)}` : WAIT, node: <LargestPanel {...panelOf(read, d?.largest)} concentration={d?.concentration.data ?? null} /> }] },
    { variant: "full", panels: [{ block: "concentration", kind: "mixed", size: view === "charts" || fill.none ? "wide" : "medium", title: "Concentration", summary: third ? `${countText(third.validators)} validators over one third` : WAIT, node: <ConcentrationPanel {...panelOf(read, d?.concentration)} /> }] },
    {
      variant: "halves",
      panels: [
        // Not a block of this answer: the panel reads the Flows tab's own, while it is shown.
        ...(fill.none ? [] : [{ block: "netDelegation", kind: "chart" as const, title: "Are the largest stakers undelegating?", summary: "The 100 largest addresses, 30 days", node: <FlowNetPanel /> }]),
        {
          block: "known",
          kind: "table",
          size: "medium",
          title: "The largest stakers",
          summary: known ? `${pctText(known.shareOfActive)} of active stake` : WAIT,
          node: <KnownPanel {...panelOf(read, d?.known)} />,
          below: { block: "queue", kind: "table", size: "medium", title: "Waiting to leave staking", summary: queue ? hypeWords(queue.hype) : WAIT, node: <QueuePanel {...panelOf(read, d?.queue)} /> },
        },
      ],
    },
    {
      variant: "full",
      panels: [
        {
          block: "outside",
kind: "table", size: "wide",
          title: "Outside the active group",
          summary: outside ? plural(outside.rows.length, "validator") : WAIT,
          node: <OutsidePanel {...panelOf(read, d?.outside, d?.changes.data ? MIXED_SOURCE : undefined)} changes={d?.changes.data ?? null} history={history} notStarted={isNotStarted(d?.changes.reasons)} />,
        },
      ],
    },
    { variant: "full", panels: [{ block: "history", kind: "chart", size: "wide", title: "Staked HYPE by day", isLine: history !== null && history.points.length < ENOUGH_DAYS, summary: history ? `Since the first reading kept` : WAIT, node: <HistoryPanel {...panelOf(read, d?.history, daysSource(history?.backfilled))} /> }] },
    { variant: "full", panels: [{ block: "concentrationByDay", kind: "chart", size: "wide", title: "Concentration by day", isLine: spread !== null && spread.points.length < ENOUGH_DAYS, summary: spreadNow ? `${spread?.group}: ${pctText(spreadNow.groupShare)} of the stake` : WAIT, node: <ConcentrationDaysPanel {...panelOf(read, d?.concentrationByDay, daysSource(spread?.backfilled))} /> }] },
  ];
  return <ValidatorsShell read={read} notReady={hook.notReady} isOff={hook.isOff} href={PAGE.overview} subject="The staking overview" lead={fill.lead} silent={fill.silent} rows={rows} faq={OVERVIEW_FAQ} report={(data) => <OverviewReport data={data} onRetry={read.refetch} />} />;
}

/** The Overview tab of the Validators section, Screen and Report from one read. */
export function OverviewPage({ initialView, initialShow }: { initialView: ViewMode; initialShow: PanelView }) {
  return (
    <ViewModeProvider initial={initialView} show={initialShow}>
      <Content />
    </ViewModeProvider>
  );
}
