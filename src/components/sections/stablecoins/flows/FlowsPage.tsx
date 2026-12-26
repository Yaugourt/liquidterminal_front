"use client";

import type { ViewMode } from "@/components/socle/view-mode";
import { ViewModeProvider } from "@/components/socle/ViewMode";
import { useStableFlows } from "@/services/stable";
import { StatusLine } from "../../perpetuals/shared/checkup/StatusLine";
import { useReadState } from "../../perpetuals/shared/read";
import { PAGE } from "../shared/bits";
import { clockText, dayText, plural, usdText } from "../shared/format";
import { panelOf } from "../shared/panel";
import { StableShell, type PanelRowEntry } from "../shared/StableShell";
import { FLOWS_FAQ } from "./faq";
import { FlowsReport } from "./FlowsReport";
import { FlowsGlancePanel, HoursPanel, LargestPanel, NotReadLine } from "./panels";

const WAIT = "Loading";

function Content() {
  const hook = useStableFlows();
  const read = useReadState(hook);
  const d = read.data;
  const glance = d?.glance.data ?? null;
  const missing = d ? (["glance", "hours", "largest"] as const).filter((name) => d[name].data === null) : [];
  const waiting = hook.reading && missing.length > 0;
  const rows: PanelRowEntry[] = [
    { variant: "full", panels: [{ block: "glance", title: "USDC credited to HyperCore", summary: WAIT, node: <FlowsGlancePanel {...panelOf(read, d?.glance)} /> }] },
    ...(glance ? [{ variant: "full" as const, panels: [{ block: "glance", key: "notRead", title: "Not read", summary: "Withdrawals and net flow", isLine: true, node: <NotReadLine {...panelOf(read, d?.glance)} /> }] }] : []),
    { variant: "full", panels: [{ block: "hours", title: "By hour", summary: glance?.busiestHour ? `Busiest: ${usdText(glance.busiestHour.usd)}, ${dayText(glance.busiestHour.at)} ${clockText(glance.busiestHour.at)}` : WAIT, node: <HoursPanel {...panelOf(read, d?.hours)} glance={glance} /> }] },
    { variant: "full", panels: [{ block: "largest", title: "Largest credits", summary: d?.largest.data ? `${plural(d.largest.data.total, "credit")} of ${usdText(d.largest.data.fromUsd)} or more` : WAIT, node: <LargestPanel {...panelOf(read, d?.largest)} /> }] },
  ];
  return (
    <StableShell
      read={read}
      notReady={hook.notReady}
      isOff={hook.isOff}
      href={PAGE.flows}
      subject="The flows"
      rows={rows}
      faq={FLOWS_FAQ}
      // While the first 24 hours are being read, one line says it for the three panels.
      lead={waiting ? <StatusLine title="The last 24 hours are being read">The ledger is read page after page: about two to three minutes the first time. The page asks again by itself every 30 seconds.</StatusLine> : undefined}
      silent={waiting ? missing : []}
      report={(data) => <FlowsReport data={data} onRetry={read.refetch} />}
    />
  );
}

/** The Flows tab of the Stablecoins section, Screen and Report from one read. */
export function FlowsPage({ initialView }: { initialView: ViewMode }) {
  return (
    <ViewModeProvider initial={initialView}>
      <Content />
    </ViewModeProvider>
  );
}
