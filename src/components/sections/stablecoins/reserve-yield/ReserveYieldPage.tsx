"use client";

import type { ViewMode } from "@/components/socle/view-mode";
import type { PanelView } from "@/components/socle/panel-view";
import { ViewModeProvider } from "@/components/socle/ViewMode";
import { usePanelView } from "@/components/socle/PanelView";
import { useStableReserveYield } from "@/services/stable";
import { useReadState } from "../../perpetuals/shared/read";
import { PAGE } from "../shared/bits";
import { countText, plural, usdText } from "../shared/format";
import { MIXED_SOURCE, panelOf } from "../shared/panel";
import { StableShell, type PanelRowEntry } from "../shared/StableShell";
import { nextSentence } from "../shared/yield-bits";
import { YIELD_FAQ } from "./faq";
import { CalendarPanel, LedgerPanel, PaymentsPanel, RatePanel, YieldGlancePanel, YieldReservePanel } from "./panels";
import { YieldReport } from "./YieldReport";

const WAIT = "Loading";

function Content() {
  const hook = useStableReserveYield();
  const read = useReadState(hook);
  const d = read.data;
  const y = d?.yield.data ?? null;
  const noDays = d?.rate.data != null && d.rate.data.days.length === 0;
  const view = usePanelView();
  const rate: PanelRowEntry = { variant: "full", panels: [{ block: "rate", kind: "mixed", title: view === "charts" && !noDays ? "Reserve, day by day" : "Implied rate", summary: d?.rate.data ? `${plural(d.rate.data.days.length, "day")} of the reserve recorded` : WAIT, isLine: noDays, node: <RatePanel {...panelOf(read, d?.rate, MIXED_SOURCE)} /> }] };
  const dates: PanelRowEntry = {
    variant: "main-side",
    panels: [
      { block: "yield", key: "calendar", kind: "chart", title: "Calendar", summary: y ? nextSentence(y.next, d?.yield.readTo ?? null) : WAIT, node: <CalendarPanel {...panelOf(read, d?.yield)} /> },
      { block: "reserve", kind: "table", size: "medium", title: "Reserve", summary: d?.reserve.data ? usdText(d.reserve.data.usd) : WAIT, node: <YieldReservePanel {...panelOf(read, d?.reserve)} /> },
    ],
  };
  const rows: PanelRowEntry[] = [
    { variant: "full", panels: [{ block: "yield", kind: "figures", title: "Reserve yield at a glance", summary: WAIT, node: <YieldGlancePanel {...panelOf(read, d?.yield)} /> }] },
    // In Charts the bars stand beside the calendar.
    { variant: "full", panels: [{ block: "yield", key: "payments", kind: "mixed", size: view === "charts" ? "medium" : "wide", title: view === "charts" ? "What each payment brought" : "Payments", summary: y ? `${usdText(y.paidInAllUsd)} in ${plural(y.payments.length, "payment")}` : WAIT, node: <PaymentsPanel {...panelOf(read, d?.yield)} /> }] },
    // In Charts the calendar comes before the rate, to stand beside the payments.
    ...(view === "charts" ? [dates, rate] : [rate, dates]),
    { variant: "full", panels: [{ block: "ledger", kind: "table", size: "wide", title: "Interest account ledger", summary: d?.ledger.data ? `${countText(d.ledger.data.total)} transfers of USDC` : WAIT, node: <LedgerPanel {...panelOf(read, d?.ledger)} assistanceFund={y?.assistanceFund ?? null} others={d?.others.data ?? null} /> }] },
  ];
  return <StableShell read={read} notReady={hook.notReady} isOff={hook.isOff} href={PAGE.reserveYield} subject="The reserve yield" rows={rows} faq={YIELD_FAQ} report={(data) => <YieldReport data={data} onRetry={read.refetch} />} />;
}

/** The Reserve yield tab of the Stablecoins section, Screen and Report from one read. */
export function ReserveYieldPage({ initialView, initialShow }: { initialView: ViewMode; initialShow: PanelView }) {
  return (
    <ViewModeProvider initial={initialView} show={initialShow}>
      <Content />
    </ViewModeProvider>
  );
}
