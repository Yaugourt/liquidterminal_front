"use client";

import type { ViewMode } from "@/components/socle/view-mode";
import { ViewModeProvider } from "@/components/socle/ViewMode";
import { useVaultsOverview } from "@/services/vaults";
import { useReadState } from "../../perpetuals/shared/read";
import { HLP_DOOR } from "../shared/bits";
import { countText, plural, shareText, signedUsdText, usdText } from "../shared/format";
import { panelOf } from "../shared/panel";
import { HistoryPanel } from "../shared/panels/HistoryPanel";
import { VaultsShell, type PanelRowEntry } from "../shared/VaultsShell";
import { OVERVIEW_FAQ } from "./faq";
import { OverviewReport } from "./OverviewReport";
import { FlowRankPanel, GainRankPanel, GlancePanel, LargestPanel, RiskPanel, SizesPanel, WhyPanel } from "./panels";
import { flowOf, riskOf } from "./results";
import { whyMoved } from "./why";

const WAIT = "Loading";

function Content() {
  const hook = useVaultsOverview();
  const read = useReadState(hook);
  const d = read.data;
  const why = d?.largest.data ? whyMoved(d.largest.data.rows) : null;
  const flow = d?.results.data ? flowOf(d.results.data) : null;
  const risk = d?.results.data ? riskOf(d.results.data) : null;
  const rows: PanelRowEntry[] = [
    { variant: "full", panels: [{ block: "glance", title: "Vaults at a glance", summary: WAIT, node: <GlancePanel {...panelOf(read, d?.glance)} /> }] },
    {
      variant: "main-side",
      panels: [
        {
          block: "hlp",
          title: "HLP value",
          summary: d?.hlp.data ? `${usdText(d.hlp.data.valueUsd)}${d.hlp.data.windows.week ? `, ${signedUsdText(d.hlp.data.windows.week.changeUsd)} over 7 days` : ""}` : WAIT,
          node: <HistoryPanel {...panelOf(read, d?.hlp)} id="vaults-hlp" title="HLP value" suffix="history" start="week" figures="full" netFlowSub="in the ledger" door={HLP_DOOR} height={300} />,
        },
        { block: "sizes", title: "Vault size", summary: d?.sizes.data ? `${countText(d.sizes.data.open)} open user vaults` : WAIT, node: <SizesPanel {...panelOf(read, d?.sizes)} /> },
      ],
    },
    {
      variant: "halves",
      panels: [
        { block: "flows", title: "Net flow", summary: d?.flows.data ? `${signedUsdText(d.flows.data.windows.week.netUsd)} over 7 days, ${plural(d.flows.data.set.read, "vault")} read` : WAIT, node: <FlowRankPanel {...panelOf(read, d?.flows)} /> },
        { block: "gains", title: "Gain and loss", summary: d?.gains.data ? `${signedUsdText(d.gains.data.windows.month.netUsd)} over 30 days, ${plural(d.gains.data.set.read, "vault")} read` : WAIT, node: <GainRankPanel {...panelOf(read, d?.gains)} /> },
      ],
    },
    {
      variant: "halves",
      panels: [
        { block: "results", title: "Which vaults paid for their risk?", summary: risk ? `${countText(risk.paid)} of ${countText(risk.rows.length)} gained more than they fell` : d?.results.data ? "The falls are being read" : WAIT, node: <RiskPanel {...panelOf(read, d?.results)} /> },
        {
          block: "largest",
          key: "why",
          title: "Do deposits follow results?",
          summary: flow ? `Money moved with the result in ${countText(flow.withResult)} of ${plural(flow.moved, "vault")}` : why ? `${plural(why.lostAndFilled, "large vault")} lost money while deposits came in` : WAIT,
          node: <WhyPanel all={panelOf(read, d?.results)} largest={panelOf(read, d?.largest)} />,
        },
      ],
    },
    { variant: "full", panels: [{ block: "largest", title: "Largest user vaults", summary: d?.glance.data ? `Ten vaults, ${shareText(d.glance.data.topTen.shareOfUserVaults)} of the value` : "The ten largest", node: <LargestPanel {...panelOf(read, d?.largest)} /> }] },
  ];
  return <VaultsShell read={read} notReady={hook.notReady} href="/vaults/overview" subject="The vaults overview" rows={rows} faq={OVERVIEW_FAQ} report={(data) => <OverviewReport data={data} onRetry={read.refetch} />} />;
}

/** The Overview of the Vaults section, Screen and Report from one read. */
export function VaultsOverviewPage({ initialView }: { initialView: ViewMode }) {
  return (
    <ViewModeProvider initial={initialView}>
      <Content />
    </ViewModeProvider>
  );
}
