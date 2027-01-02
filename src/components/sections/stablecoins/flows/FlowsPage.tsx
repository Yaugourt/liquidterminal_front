"use client";

import type { ViewMode } from "@/components/socle/view-mode";
import type { PanelView } from "@/components/socle/panel-view";
import { ViewModeProvider } from "@/components/socle/ViewMode";
import { useStableFlows } from "@/services/stable";
import { StatusLine } from "../../perpetuals/shared/checkup/StatusLine";
import { useReadState } from "../../perpetuals/shared/read";
import { PAGE } from "../shared/bits";
import { countText, plural, signedUsdText, usdText } from "../shared/format";
import { panelOf } from "../shared/panel";
import { StableShell, type PanelRowEntry } from "../shared/StableShell";
import { FLOWS_FAQ } from "./faq";
import { FlowsReport } from "./FlowsReport";
import { HISTORY_TITLE, HistoryPanel } from "./HistoryPanel";
import { CountsPanel, FlowsGlancePanel, HoursPanel, LargestPanel, NetPanel, NotReadLine, ReceiversPanel } from "./panels";

const WAIT = "Loading";

function Content() {
  const hook = useStableFlows();
  const read = useReadState(hook);
  const d = read.data;
  const glance = d?.glance.data ?? null;
  const missing = d ? (["glance", "hours", "largest"] as const).filter((name) => d[name].data === null) : [];
  const waiting = hook.reading && missing.length > 0;
  const rows: PanelRowEntry[] = [
    { variant: "full", panels: [{ block: "glance", kind: "figures", title: "USDC over the HyperEVM route", summary: WAIT, node: <FlowsGlancePanel {...panelOf(read, d?.glance)} /> }] },
    ...(glance ? [{ variant: "full" as const, panels: [{ block: "glance", key: "notRead", kind: "figures" as const, title: "One route only", summary: "HyperEVM", isLine: true, node: <NotReadLine {...panelOf(read, d?.glance)} /> }] }] : []),
    { variant: "full", panels: [{ block: "hours", kind: "mixed", size: "wide", title: "Is USDC entering or leaving HyperCore?", summary: glance ? `Net ${signedUsdText(glance.netUsd)} in ${glance.window.hours} hours` : WAIT, node: <HoursPanel {...panelOf(read, d?.hours)} /> }] },
    { variant: "full", panels: [{ block: "history", ownRead: true, kind: "mixed", size: "wide", title: HISTORY_TITLE, summary: "By day, from our own record", node: <HistoryPanel /> }] },
    {
      variant: "halves",
      panels: [
        { block: "hours", key: "net", kind: "chart", title: "Did the net build up steadily?", summary: glance ? `${signedUsdText(glance.netUsd)} at the end` : WAIT, node: <NetPanel {...panelOf(read, d?.hours)} /> },
        { block: "hours", key: "counts", kind: "chart", title: "How many transfers an hour?", summary: glance ? `${countText(glance.credits)} in, ${countText(glance.out.sends)} out` : WAIT, node: <CountsPanel {...panelOf(read, d?.hours)} /> },
      ],
    },
    { variant: "full", panels: [{ block: "largest", kind: "mixed", size: "wide", title: "Largest credits", summary: d?.largest.data ? `${plural(d.largest.data.total, "credit")} of ${usdText(d.largest.data.fromUsd)} or more` : WAIT, node: <LargestPanel {...panelOf(read, d?.largest)} period={glance?.window ?? null} /> }] },
    { variant: "full", panels: [{ block: "glance", key: "receivers", kind: "table", size: "wide", title: "Who was credited?", summary: glance ? `${countText(glance.receivingAccounts)} accounts` : WAIT, node: <ReceiversPanel {...panelOf(read, d?.glance)} largest={d?.largest.data ?? null} /> }] },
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
export function FlowsPage({ initialView, initialShow }: { initialView: ViewMode; initialShow: PanelView }) {
  return (
    <ViewModeProvider initial={initialView} show={initialShow}>
      <Content />
    </ViewModeProvider>
  );
}
