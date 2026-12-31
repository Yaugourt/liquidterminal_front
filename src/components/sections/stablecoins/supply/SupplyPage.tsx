"use client";

import type { ViewMode } from "@/components/socle/view-mode";
import type { PanelView } from "@/components/socle/panel-view";
import { ViewModeProvider } from "@/components/socle/ViewMode";
import { usePanelView } from "@/components/socle/PanelView";
import { COUNTED_SYMBOLS, useStableSupply } from "@/services/stable";
import { useReadState } from "../../perpetuals/shared/read";
import { PAGE } from "../shared/bits";
import { countText, plural, shareText, usdText } from "../shared/format";
import { MIXED_SOURCE, panelOf, SERIES_SOURCE } from "../shared/panel";
import { WindowsPanel } from "../shared/panels/WindowsPanel";
import { StableShell, type PanelEntry, type PanelRowEntry } from "../shared/StableShell";
import { SUPPLY_FAQ } from "./faq";
import { BalancesPanel, DepthPanel, HoldersPanel, ListedPanel, minutesOf, MintsPanel, StepsPanel, SupplyGlancePanel, TopHoldersPanel } from "./panels";
import { SupplyReport } from "./SupplyReport";

const WAIT = "Loading";

function Content() {
  const hook = useStableSupply();
  const read = useReadState(hook);
  const d = read.data;
  const holders = d?.holders.data?.USDC?.windows.y1 ?? null;
  const top = d?.topHolders.data?.rows[0] ?? null;
  const listed = d?.listed.data ?? null;
  const view = usePanelView();
  // In Charts the three balances stand side by side; in All and Tables one panel has the switch. The tables of the windows
  // are for Tables: in All the two charts give them one window at a time.
  const balancesBy = view === "charts" ? COUNTED_SYMBOLS.filter((symbol) => symbol === "USDC" || d?.history.data?.[symbol]) : [undefined];
  const balancesPanels: PanelEntry[] = balancesBy.map((only) => {
    const symbol = only ?? "USDC";
    const last = d?.history.data?.[symbol]?.windows.d90 ?? null;
    return {
      block: "history",
      key: only && only !== "USDC" ? `history-${only}` : undefined,
      // Without its block the panel is one line under the board: in Tables too, where it has a table.
      kind: d?.history.data === null ? "mixed" : "chart",
      size: only ? "small" : "wide",
      title: only ? `${only} in spot balances` : "Spot balances",
      summary: last ? `${symbol} ${usdText(last.to.value)}, peak ${usdText(last.peak.value)} over 90 days` : WAIT,
      node: <BalancesPanel {...panelOf(read, d?.history, SERIES_SOURCE)} only={only} />,
    };
  });
  const windowsPanel = (block: "history" | "holders", title: string, unit: "usd" | "count"): PanelEntry[] =>
    view === "tables"
      ? [{
          block,
          key: `${block}-windows`,
          kind: "table",
          size: "wide",
          title,
          summary: "USDC, USDT0 and USDE, by window",
          node: (
            <WindowsPanel
              {...panelOf(read, d?.[block], SERIES_SOURCE)}
              id={`supply-windows-${block}`}
              title={title}
              unit={unit}
              series={COUNTED_SYMBOLS.map((symbol) => ({ name: symbol, history: d?.[block].data?.[symbol] }))}
              windows={block === "history" ? ["d90", "y1", "all"] : ["d90", "y1"]}
              measure={unit === "usd" ? "Spot balances, in dollars" : "Addresses with a spot balance: an address is not a user"}
            />
          ),
        }]
      : [];
  const rows: PanelRowEntry[] = [
    { variant: "full", panels: [{ block: "counted", kind: "figures", title: "Supply at a glance", summary: WAIT, node: <SupplyGlancePanel {...panelOf(read, d?.counted)} /> }] },
    {
      variant: "full",
      panels: [{ block: "realSupply", kind: "mixed", size: "wide", title: view === "charts" ? "ERC-20 supply: held for HyperCore or free" : "Supply, step by step", summary: view === "charts" ? "For each counted stablecoin" : "From the maximum to what is counted", node: <StepsPanel supplies={panelOf(read, d?.realSupply)} reserve={panelOf(read, d?.reserve)} /> }],
    },
    { variant: "full", panels: [...balancesPanels, ...windowsPanel("history", "Spot balances by window", "usd")] },
    { variant: "full", panels: [{ block: "reserve", kind: "table", size: "wide", title: "USDC in depth", summary: d?.reserve.data ? `${usdText(d.reserve.data.usd)} of reserve` : WAIT, node: <DepthPanel {...panelOf(read, d?.reserve, d?.reserve.data?.outsideSpot ? MIXED_SOURCE : "hyperliquid")} /> }] },
    { variant: "full", panels: [{ block: "mints", kind: "table", size: "wide", title: "Mints and burns", summary: d?.mints.data ? `${plural(d.mints.data.minted.count + d.mints.data.burned.count, "transfer")} in about ${minutesOf(d.mints.data)} minutes` : WAIT, node: <MintsPanel {...panelOf(read, d?.mints)} /> }] },
    { variant: "full", panels: [{ block: "listed", kind: "table", size: "wide", title: "Other stablecoins", summary: listed ? `${countText(listed.rows.filter((row) => row.status === "counted").length)} counted, ${countText(listed.rows.filter((row) => row.status !== "counted").length)} left out` : WAIT, node: <ListedPanel {...panelOf(read, d?.listed)} /> }] },
    {
      variant: "main-side",
      panels: [
        { block: "holders", kind: d?.holders.data === null ? "mixed" : "chart", size: view === "charts" ? "wide" : undefined, title: "Holders", summary: holders ? `${countText(holders.to.value)} addresses hold USDC` : WAIT, node: <HoldersPanel {...panelOf(read, d?.holders, SERIES_SOURCE)} /> },
        ...windowsPanel("holders", "Holders by window", "count"),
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
