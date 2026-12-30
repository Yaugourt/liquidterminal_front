"use client";

import type { ViewMode } from "@/components/socle/view-mode";
import type { PanelView } from "@/components/socle/panel-view";
import { ViewModeProvider } from "@/components/socle/ViewMode";
import { useStableOverview } from "@/services/stable";
import { useReadState } from "../../perpetuals/shared/read";
import { PAGE } from "../shared/bits";
import { countText, plural, shareText, usdText } from "../shared/format";
import { MIXED_SOURCE, panelOf, SERIES_SOURCE } from "../shared/panel";
import { StableShell, type PanelRowEntry } from "../shared/StableShell";
import { nextSentence } from "../shared/yield-bits";
import { OVERVIEW_FAQ } from "./faq";
import { OverviewReport } from "./OverviewReport";
import { BooksPanel, CountedPanel, CreditedPanel, ReservePanel, RolesPanel, SpotHistoryPanel, StablecoinsPanel, YieldPanel } from "./panels";

const WAIT = "Loading";

function Content() {
  const hook = useStableOverview();
  const read = useReadState(hook);
  const d = read.data;
  const usdc = d?.history.data?.usdc.windows.d90 ?? null;
  const usdcRole = d?.roles.data?.rows.find((row) => row.symbol === "USDC") ?? null;
  const rows: PanelRowEntry[] = [
    { variant: "full", panels: [{ block: "counted", kind: "figures", title: "Dollars on Hyperliquid", summary: WAIT, node: <CountedPanel {...panelOf(read, d?.counted)} /> }] },
    {
      variant: "main-side",
      panels: [
        { block: "history", kind: "chart", size: "wide", title: "In spot balances", summary: usdc ? `${usdText(usdc.to.value)} of USDC, ${shareText(Math.abs(usdc.fromPeakShare))} under its 90 day peak` : WAIT, node: <SpotHistoryPanel {...panelOf(read, d?.history, SERIES_SOURCE)} /> },
        { block: "reserve", kind: "table", size: "medium", title: "Where the USDC sits", summary: d?.reserve.data ? `${usdText(d.reserve.data.usd)} of reserve, ${shareText(d.reserve.data.treasury.shareOfReserve)} at the treasury` : WAIT, node: <ReservePanel {...panelOf(read, d?.reserve, d?.reserve.data?.outsideSpot ? MIXED_SOURCE : "hyperliquid")} /> },
      ],
    },
    { variant: "full", panels: [{ block: "table", kind: "table", size: "wide", title: "Stablecoins counted", summary: d?.table.data ? d.table.data.rows.map((row) => row.symbol).join(", ") : WAIT, node: <StablecoinsPanel {...panelOf(read, d?.table, MIXED_SOURCE)} /> }] },
    {
      variant: "main-side",
      panels: [
        { block: "books", kind: "table", size: "medium", title: "Order books", summary: d?.books.data ? `${plural(d.books.data.rows.length, "pair")} against USDC` : WAIT, node: <BooksPanel {...panelOf(read, d?.books)} /> },
        { block: "credited", kind: "table", size: "medium", title: "Credited to HyperCore", summary: d?.credited.data ? `${usdText(d.credited.data.usd)} in ${plural(d.credited.data.credits, "credit")}, 24h` : WAIT, node: <CreditedPanel {...panelOf(read, d?.credited)} /> },
      ],
    },
    {
      variant: "main-side",
      panels: [
        { block: "roles", kind: "table", size: "wide", title: "What each is used for", summary: usdcRole ? `USDC prices ${countText(usdcRole.pairs)} spot pairs` : WAIT, node: <RolesPanel {...panelOf(read, d?.roles)} /> },
        { block: "reserveYield", kind: "table", size: "medium", title: "Reserve yield", summary: d?.reserveYield.data ? `Next payment ${nextSentence(d.reserveYield.data.next, d.reserveYield.readTo)}` : WAIT, node: <YieldPanel {...panelOf(read, d?.reserveYield)} /> },
      ],
    },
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
