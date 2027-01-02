"use client";

import type { ViewMode } from "@/components/socle/view-mode";
import type { PanelView } from "@/components/socle/panel-view";
import { ViewModeProvider } from "@/components/socle/ViewMode";
import { useStakingFlows } from "@/services/validators";
import { useReadState } from "../../perpetuals/shared/read";
import { PAGE } from "../shared/bits";
import { countText, hypeWords, signedHypeText } from "../shared/format";
import { MIXED_SOURCE, panelOf } from "../shared/panel";
import { ValidatorsShell, type PanelRowEntry } from "../shared/ValidatorsShell";
import { FLOWS_FAQ } from "./faq";
import { FlowsReport } from "./FlowsReport";
import { ChangePanel, EventsPanel, MovesPanel, PendingPanel, QueuePanel, WindowsPanel } from "./panels";
import { QUEUE_HISTORY_TITLE, QueueHistoryPanel } from "./QueueHistoryPanel";

const WAIT = "Loading";

function Content() {
  const hook = useStakingFlows();
  const read = useReadState(hook);
  const d = read.data;
  const change = d?.change.data ?? null;
  const month = d?.windows.data?.windows.month ?? null;
  const [known, all] = [d?.queue.data ?? null, d?.queueAll.data ?? null];
  const rows: PanelRowEntry[] = [
    { variant: "full", panels: [{ block: "windows", kind: "mixed", size: "wide", title: "Delegated and undelegated", summary: month ? `${signedHypeText(month.netHype)} HYPE over 30 days` : WAIT, node: <WindowsPanel {...panelOf(read, d?.windows)} /> }] },
    { variant: "full", panels: [{ block: "events", key: "moves", kind: "chart", size: "wide", title: "Moves between validators", summary: d?.events.data ? "By validator, over 30 days" : WAIT, node: <MovesPanel {...panelOf(read, d?.events)} /> }] },
    {
      variant: "halves",
      panels: [
        { block: "queueAll", kind: "mixed", size: "medium", title: "Waiting to leave, every address", summary: all ? hypeWords(all.hype) : WAIT, node: <QueuePanel {...panelOf(read, d?.queueAll)} known={false} /> },
        { block: "queue", kind: "mixed", size: "medium", title: "Waiting to leave, the largest stakers", summary: known ? hypeWords(known.hype) : WAIT, node: <QueuePanel {...panelOf(read, d?.queue)} known /> },
      ],
    },
    { variant: "full", panels: [{ block: "queueHistory", ownRead: true, kind: "mixed", size: "wide", title: QUEUE_HISTORY_TITLE, summary: "By day, from our own record", node: <QueueHistoryPanel /> }] },
    // The list draws one of the two queues: it stays while either is read.
    ...(d === null || all || known ? [{ variant: "full" as const, panels: [{ block: all || !known ? "queueAll" : "queue", key: "pending", kind: "mixed" as const, size: "wide" as const, title: "Pending withdrawals", summary: all ? `${countText(all.withdrawals)} over every address` : known ? countText(known.withdrawals) : WAIT, node: <PendingPanel all={all} known={known} state={panelOf(read, all ? d?.queueAll : d?.queue).state} /> }] }] : []),
    { variant: "full", panels: [{ block: "change", kind: "table", size: "wide", title: "Stake change by validator", summary: change ? `${signedHypeText(change.changeHype)} HYPE, rewards included` : WAIT, node: <ChangePanel {...panelOf(read, d?.change, MIXED_SOURCE)} /> }] },
    { variant: "full", panels: [{ block: "events", kind: "table", size: "wide", title: "Largest events", summary: d?.events.data ? `${countText(d.events.data.total)} events over 30 days` : WAIT, node: <EventsPanel {...panelOf(read, d?.events)} windows={d?.windows.data?.windows ?? null} /> }] },
  ];
  // The mockup opens on the change of every validator; until an earlier day is kept, the page opens on what it has.
  const ordered = change || d === null ? [rows[rows.length - 2], ...rows.slice(0, -2), rows[rows.length - 1]] : rows;
  return <ValidatorsShell read={read} notReady={hook.notReady} isOff={hook.isOff} href={PAGE.flows} subject="The staking flows" rows={ordered} faq={FLOWS_FAQ} report={(data) => <FlowsReport data={data} onRetry={read.refetch} />} />;
}

/** The Flows tab of the Validators section, Screen and Report from one read. */
export function FlowsPage({ initialView, initialShow }: { initialView: ViewMode; initialShow: PanelView }) {
  return (
    <ViewModeProvider initial={initialView} show={initialShow}>
      <Content />
    </ViewModeProvider>
  );
}
