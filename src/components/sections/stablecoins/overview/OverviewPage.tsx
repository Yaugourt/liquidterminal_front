"use client";

import type { ViewMode } from "@/components/socle/view-mode";
import type { PanelView } from "@/components/socle/panel-view";
import { ViewModeProvider } from "@/components/socle/ViewMode";
import { usePanelView } from "@/components/socle/PanelView";
import { useStableOverview } from "@/services/stable";
import { useReadState } from "../../perpetuals/shared/read";
import { PAGE, SUPPLY_DOOR } from "../shared/bits";
import { dayChanges } from "../shared/charts-model";
import { changeFacts } from "../shared/day-change-model";
import { countText, plural, shareText, signedUsdText, usdText } from "../shared/format";
import { MIXED_SOURCE, panelOf, SERIES_SOURCE } from "../shared/panel";
import { WindowsPanel } from "../shared/panels/WindowsPanel";
import { StableShell, type PanelEntry, type PanelRowEntry } from "../shared/StableShell";
import { nextSentence } from "../shared/yield-bits";
import { OVERVIEW_FAQ } from "./faq";
import { OverviewReport } from "./OverviewReport";
import { BooksPanel, CountedPanel, CreditedPanel, OthersHistoryPanel, ReservePanel, RolesPanel, SpotChangePanel, SpotHistoryPanel, StablecoinsPanel, YieldPanel } from "./panels";

const WAIT = "Loading";

function Content() {
  const hook = useStableOverview();
  const read = useReadState(hook);
  const d = read.data;
  const usdc = d?.history.data?.usdc.windows.d90 ?? null;
  const usdcRole = d?.roles.data?.rows.find((row) => row.symbol === "USDC") ?? null;
  const view = usePanelView();
  const others = d?.history.data?.others.windows.d90 ?? null;
  const lastChange = d?.history.data ? changeFacts(dayChanges(d.history.data.usdc, 90)).last : null;
  // Two panels stand in one view only, so All does not grow by what it already holds: the second series beside the first
  // in Charts (in All a switch shows it), the table of the windows in Tables (in All the chart gives them one by one).
  const inCharts: PanelEntry[] = view === "charts" ? [{ block: "history", key: "history-others", kind: "chart", title: "USDT0 and USDE in spot balances", summary: others ? `${usdText(others.to.value)}, on its own scale` : WAIT, node: <OthersHistoryPanel {...panelOf(read, d?.history, SERIES_SOURCE)} /> }] : [];
  const inTables: PanelEntry[] =
    view === "tables"
      ? [{
          block: "history",
          key: "history-windows",
          kind: "table",
          size: "wide",
          title: "Spot balances over four windows",
          summary: "USDC and the others, from 30 days to all",
          node: (
            <WindowsPanel
              {...panelOf(read, d?.history, SERIES_SOURCE)}
              id="stable-windows"
              title="Spot balances over four windows"
              unit="usd"
              series={[{ name: "USDC", history: d?.history.data?.usdc }, { name: "Others", history: d?.history.data?.others }]}
              measure="Others: USDT0 and USDE together"
              door={SUPPLY_DOOR}
            />
          ),
        }]
      : [];
  const rows: PanelRowEntry[] = [
    { variant: "full", panels: [{ block: "counted", kind: "figures", title: "Dollars on Hyperliquid", summary: WAIT, node: <CountedPanel {...panelOf(read, d?.counted)} /> }] },
    {
      variant: "main-side",
      panels: [
        // Without its block the panel is one line under the board: in Tables too, where it has a table.
        { block: "history", kind: d?.history.data === null ? "mixed" : "chart", title: view === "charts" && d?.history.data ? "USDC in spot balances" : "In spot balances", summary: usdc ? `${usdText(usdc.to.value)} of USDC, ${shareText(Math.abs(usdc.fromPeakShare))} under its 90 day peak` : WAIT, node: <SpotHistoryPanel {...panelOf(read, d?.history, SERIES_SOURCE)} /> },
        ...inCharts,
        ...inTables,
        { block: "reserve", kind: "table", size: "medium", title: "Where the USDC sits", summary: d?.reserve.data ? `${usdText(d.reserve.data.usd)} of reserve, ${shareText(d.reserve.data.treasury.shareOfReserve)} at the treasury` : WAIT, node: <ReservePanel {...panelOf(read, d?.reserve, d?.reserve.data?.outsideSpot ? MIXED_SOURCE : "hyperliquid")} /> },
      ],
    },
    { variant: "full", panels: [{ block: "table", kind: "table", size: "wide", title: "Stablecoins counted", summary: d?.table.data ? d.table.data.rows.map((row) => row.symbol).join(", ") : WAIT, node: <StablecoinsPanel {...panelOf(read, d?.table, MIXED_SOURCE)} /> }] },
    {
      variant: "halves",
      panels: [
        { block: "history", key: "history-change", kind: "chart", size: "wide", title: "Change of spot balances, day by day", summary: lastChange ? `${signedUsdText(lastChange.change)} of USDC on the last full day` : WAIT, node: <SpotChangePanel {...panelOf(read, d?.history, SERIES_SOURCE)} /> },
        { block: "books", kind: "mixed", size: "medium", title: "Order books", summary: d?.books.data ? `${plural(d.books.data.rows.length, "pair")} against USDC` : WAIT, node: <BooksPanel {...panelOf(read, d?.books)} /> },
      ],
    },
    {
      variant: "halves",
      panels: [
        { block: "credited", kind: "table", size: "medium", title: "Credited to HyperCore", summary: d?.credited.data ? `${usdText(d.credited.data.usd)} in ${plural(d.credited.data.credits, "credit")}, 24h` : WAIT, node: <CreditedPanel {...panelOf(read, d?.credited)} /> },
        { block: "reserveYield", kind: "table", size: "medium", title: "Reserve yield", summary: d?.reserveYield.data ? `Next payment ${nextSentence(d.reserveYield.data.next, d.reserveYield.readTo)}` : WAIT, node: <YieldPanel {...panelOf(read, d?.reserveYield)} /> },
      ],
    },
    { variant: "full", panels: [{ block: "roles", kind: "table", size: "wide", title: "What each is used for", summary: usdcRole ? `USDC prices ${countText(usdcRole.pairs)} spot pairs` : WAIT, node: <RolesPanel {...panelOf(read, d?.roles)} /> }] },
  ];
  return <StableShell read={read} notReady={hook.notReady} isOff={hook.isOff} href={PAGE.overview} subject="The stablecoins overview" rows={rows} faq={OVERVIEW_FAQ} report={(data) => <OverviewReport data={data} onRetry={read.refetch} />} />;
}

/** The Overview of the Stablecoins section, Screen and Report from one read. */
export function OverviewPage({ initialView, initialShow }: { initialView: ViewMode; initialShow: PanelView }) {
  return (
    <ViewModeProvider initial={initialView} show={initialShow}>
      <Content />
    </ViewModeProvider>
  );
}
