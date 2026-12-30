"use client";

import type { ViewMode } from "@/components/socle/view-mode";
import type { PanelView } from "@/components/socle/panel-view";
import { ViewModeProvider } from "@/components/socle/ViewMode";
import { useStableSupply } from "@/services/stable";
import { useReadState } from "../../perpetuals/shared/read";
import { PAGE } from "../shared/bits";
import { countText, plural, shareText, usdText } from "../shared/format";
import { MIXED_SOURCE, panelOf, SERIES_SOURCE } from "../shared/panel";
import { StableShell, type PanelRowEntry } from "../shared/StableShell";
import { SUPPLY_FAQ } from "./faq";
import { BalancesPanel, DepthPanel, HoldersPanel, ListedPanel, minutesOf, MintsPanel, StepsPanel, SupplyGlancePanel, TopHoldersPanel } from "./panels";
import { SupplyReport } from "./SupplyReport";

const WAIT = "Loading";

function Content() {
  const hook = useStableSupply();
  const read = useReadState(hook);
  const d = read.data;
  const balances = d?.history.data?.USDC?.windows.d90 ?? null;
  const holders = d?.holders.data?.USDC?.windows.y1 ?? null;
  const top = d?.topHolders.data?.rows[0] ?? null;
  const listed = d?.listed.data ?? null;
  const rows: PanelRowEntry[] = [
    { variant: "full", panels: [{ block: "counted", kind: "figures", title: "Supply at a glance", summary: WAIT, node: <SupplyGlancePanel {...panelOf(read, d?.counted)} /> }] },
    {
      variant: "full",
      panels: [{ block: "realSupply", kind: "table", size: "wide", title: "Supply, step by step", summary: "From the maximum to what is counted", node: <StepsPanel supplies={panelOf(read, d?.realSupply)} reserve={panelOf(read, d?.reserve)} /> }],
    },
    { variant: "full", panels: [{ block: "history", kind: "chart", size: "wide", title: "Spot balances", summary: balances ? `USDC ${usdText(balances.to.value)}, peak ${usdText(balances.peak.value)} over 90 days` : WAIT, node: <BalancesPanel {...panelOf(read, d?.history, SERIES_SOURCE)} /> }] },
    { variant: "full", panels: [{ block: "reserve", kind: "table", size: "wide", title: "USDC in depth", summary: d?.reserve.data ? `${usdText(d.reserve.data.usd)} of reserve` : WAIT, node: <DepthPanel {...panelOf(read, d?.reserve, d?.reserve.data?.outsideSpot ? MIXED_SOURCE : "hyperliquid")} /> }] },
    { variant: "full", panels: [{ block: "mints", kind: "table", size: "wide", title: "Mints and burns", summary: d?.mints.data ? `${plural(d.mints.data.minted.count + d.mints.data.burned.count, "transfer")} in about ${minutesOf(d.mints.data)} minutes` : WAIT, node: <MintsPanel {...panelOf(read, d?.mints)} /> }] },
    { variant: "full", panels: [{ block: "listed", kind: "table", size: "wide", title: "Other stablecoins", summary: listed ? `${countText(listed.rows.filter((row) => row.status === "counted").length)} counted, ${countText(listed.rows.filter((row) => row.status !== "counted").length)} left out` : WAIT, node: <ListedPanel {...panelOf(read, d?.listed)} /> }] },
    {
      variant: "main-side",
      panels: [
        { block: "holders", kind: "chart", title: "Holders", summary: holders ? `${countText(holders.to.value)} addresses hold USDC` : WAIT, node: <HoldersPanel {...panelOf(read, d?.holders, SERIES_SOURCE)} /> },
        { block: "topHolders", kind: "table", size: "medium", title: "Top holders", summary: top ? `First ${top.rows.length} rows: ${shareText(top.rowsShareOfSpotBalances)} of the ${top.symbol} on spot` : WAIT, node: <TopHoldersPanel {...panelOf(read, d?.topHolders, SERIES_SOURCE)} /> },
      ],
    },
  ];
  return <StableShell read={read} notReady={hook.notReady} isOff={hook.isOff} href={PAGE.supply} subject="The supplies" rows={rows} faq={SUPPLY_FAQ} report={(data) => <SupplyReport data={data} onRetry={read.refetch} />} />;
}

/** The Supply tab of the Stablecoins section, Screen and Report from one read. */
export function SupplyPage({ initialView, initialShow }: { initialView: ViewMode; initialShow: PanelView }) {
  return (
    <ViewModeProvider initial={initialView} show={initialShow}>
      <Content />
    </ViewModeProvider>
  );
}
