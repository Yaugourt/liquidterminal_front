"use client";

import type { PanelView } from "@/components/socle/panel-view";
import type { ViewMode } from "@/components/socle/view-mode";
import { ViewModeProvider } from "@/components/socle/ViewMode";
import { useVaultsOverview } from "@/services/vaults";
import { useReadState } from "../../perpetuals/shared/read";
import { HLP_DOOR } from "../shared/bits";
import { countText, plural, returnText, shareText, signedUsdText, usdText, WINDOW_WORDS } from "../shared/format";
import { panelOf } from "../shared/panel";
import { spreadOf } from "../shared/spread";
import { useTwinPart } from "../shared/Twin";
import { HistoryPanel } from "../shared/panels/HistoryPanel";
import { VaultsShell, type PanelRowEntry } from "../shared/VaultsShell";
import { OVERVIEW_FAQ } from "./faq";
import { NOTHING } from "./labels";
import { OverviewReport } from "./OverviewReport";
import { FlowRankPanel, GainRankPanel, GlancePanel, LargestPanel, RiskPanel, SizesPanel, TWIN_TITLES, WhyPanel } from "./panels";
import { flowOf, flowWindow, gainWindow, riskOf } from "./results";
import { MonthPanel, SizeReturnPanel } from "./SpreadPanels";
import { whyMoved } from "./why";

const WAIT = "Loading";

function Content() {
  const hook = useVaultsOverview();
  const read = useReadState(hook);
  const d = read.data;
  const why = d?.largest.data ? whyMoved(d.largest.data.rows) : null;
  const flow = d?.results.data ? flowOf(d.results.data) : null;
  const risk = d?.results.data ? riskOf(d.results.data) : null;
  const spread = d?.results.data ? spreadOf(d.results.data.rows) : null;
  const part = useTwinPart("table");
  // The windows the two rankings open on: the summary of a fold gives the figure of the panel under it.
  const flowsOver = d?.flows.data ? flowWindow(d.flows.data) : null;
  const gainsOver = d?.gains.data ? gainWindow(d.gains.data) : null;
  const tooFew = d?.results.data && !spread ? NOTHING.few : null;
  const rows: PanelRowEntry[] = [
    { variant: "full", panels: [{ block: "glance", kind: "figures", title: "Vaults at a glance", summary: WAIT, node: <GlancePanel {...panelOf(read, d?.glance)} /> }] },
    {
      variant: "main-side",
      panels: [
        {
          block: "hlp",
          kind: "mixed",
          size: "medium",
          title: "HLP value",
          summary: d?.hlp.data ? `${usdText(d.hlp.data.valueUsd)}${d.hlp.data.windows.week ? `, ${signedUsdText(d.hlp.data.windows.week.changeUsd)} over 7 days` : ""}` : WAIT,
          node: <HistoryPanel {...panelOf(read, d?.hlp)} id="vaults-hlp" title="HLP value" suffix="history" start="week" figures="full" netFlowSub="in the ledger" door={HLP_DOOR} height={300} />,
        },
        { block: "sizes", kind: "mixed", size: "medium", title: TWIN_TITLES.sizes[part], summary: d?.sizes.data ? `${countText(d.sizes.data.open)} open user vaults` : WAIT, node: <SizesPanel {...panelOf(read, d?.sizes)} /> },
      ],
    },
    {
      variant: "halves",
      panels: [
        { block: "flows", kind: "mixed", size: "medium", title: TWIN_TITLES.flows[part], summary: d?.flows.data && flowsOver ? `${signedUsdText(d.flows.data.windows[flowsOver].netUsd)} over ${WINDOW_WORDS[flowsOver]}, ${plural(d.flows.data.set.read, "vault")} read` : WAIT, nothing: d?.flows.data && !flowsOver ? NOTHING.flows : null, node: <FlowRankPanel {...panelOf(read, d?.flows)} /> },
        { block: "gains", kind: "mixed", size: "medium", title: TWIN_TITLES.gains[part], summary: d?.gains.data && gainsOver ? `${signedUsdText(d.gains.data.windows[gainsOver].netUsd)} over ${WINDOW_WORDS[gainsOver]}, ${plural(d.gains.data.set.read, "vault")} read` : WAIT, nothing: d?.gains.data && !gainsOver ? NOTHING.gains : null, node: <GainRankPanel {...panelOf(read, d?.gains)} /> },
      ],
    },
    {
      variant: "halves",
      panels: [
        { block: "results", kind: "mixed", size: part === "chart" ? "medium" : "wide", title: "Which vaults paid for their risk?", summary: risk ? `${countText(risk.paid)} of ${countText(risk.rows.length)} gained more than they fell` : WAIT, nothing: d?.results.data && !risk ? NOTHING.risk : null, node: <RiskPanel {...panelOf(read, d?.results)} /> },
        {
          block: "largest",
          key: "why",
          kind: "chart",
          title: "Do deposits follow results?",
          summary: flow ? `Money moved with the result in ${countText(flow.withResult)} of ${plural(flow.moved, "vault")}` : why ? `${plural(why.lostAndFilled, "large vault")} lost money while deposits came in` : WAIT,
          nothing: d?.largest.data && !flow && !why ? NOTHING.few : null,
          node: <WhyPanel all={panelOf(read, d?.results)} largest={panelOf(read, d?.largest)} />,
        },
      ],
    },
    {
      variant: "halves",
      panels: [
        { block: "results", key: "size-return", kind: "chart", title: "Do bigger vaults do better?", summary: spread ? `${plural(spread.rows.length, "vault")}, by value and return` : WAIT, nothing: tooFew, node: <SizeReturnPanel {...panelOf(read, d?.results)} /> },
        { block: "results", key: "month", kind: "chart", title: "How did the vaults do?", summary: spread ? `Median ${returnText(spread.median)} over 30 days, ${countText(spread.up)} of ${countText(spread.rows.length)} up` : WAIT, nothing: tooFew, node: <MonthPanel {...panelOf(read, d?.results)} /> },
      ],
    },
    { variant: "full", panels: [{ block: "largest", kind: "table", title: "Largest user vaults", summary: d?.glance.data ? `Ten vaults, ${shareText(d.glance.data.topTen.shareOfUserVaults)} of the value` : "The ten largest", node: <LargestPanel {...panelOf(read, d?.largest)} /> }] },
  ];
  return <VaultsShell read={read} notReady={hook.notReady} href="/vaults/overview" subject="The vaults overview" rows={rows} faq={OVERVIEW_FAQ} report={(data) => <OverviewReport data={data} onRetry={read.refetch} />} />;
}

/** The Overview of the Vaults section, Screen and Report from one read. */
export function VaultsOverviewPage({ initialView, initialShow }: { initialView: ViewMode; initialShow: PanelView }) {
  return (
    <ViewModeProvider initial={initialView} show={initialShow}>
      <Content />
    </ViewModeProvider>
  );
}
