"use client";

import { useMemo, useState } from "react";
import type { ViewMode } from "@/components/socle/view-mode";
import { ViewModeProvider } from "@/components/socle/ViewMode";
import { useVaultsHlp, type VaultsHlp, type VaultWindow } from "@/services/vaults";
import { useHlpDaily } from "@/services/vaults/hlp-daily";
import { useReadState } from "../../perpetuals/shared/read";
import { listText } from "../shared/columns";
import { plural, shareText, signedUsdText, usdText } from "../shared/format";
import { panelOf } from "../shared/panel";
import { DepositorsPanel } from "../shared/panels/DepositorsPanel";
import { FlowsPanel, WithdrawalsPanel } from "../shared/panels/FlowsPanel";
import { HistoryPanel } from "../shared/panels/HistoryPanel";
import { VaultsShell, type PanelRowEntry } from "../shared/VaultsShell";
import { dailySummary, FollowersPanel, LiquidationDaysPanel } from "./DailyPanels";
import { HLP_FAQ } from "./faq";
import { HlpReport } from "./HlpReport";
import { accountNames } from "./labels";
import { CompositionPanel, HlpGlancePanel, HlpPositionsPanel } from "./panels";

const WAIT = "Loading";
const isWhole = (data: VaultsHlp) => {
  const book = data.positions.data;
  return book === null || book.rows.length >= book.total;
};

function Content() {
  const [all, setAll] = useState(false);
  const [window, setWindow] = useState<VaultWindow>("week");
  const hook = useVaultsHlp(all);
  const read = useReadState(hook);
  const daily = useReadState(useHlpDaily());
  const d = read.data;
  const nameOf = useMemo(() => accountNames(d?.composition.data ?? null), [d]);
  // The page keeps the previous answer while the one with every position loads.
  const loadingAll = all && d !== null && !isWhole(d);
  const flows = panelOf(read, d?.flows);
  const windows = d?.flows.data ?? null;
  const rows: PanelRowEntry[] = [
    { variant: "full", panels: [{ block: "glance", title: "HLP at a glance", summary: WAIT, node: <HlpGlancePanel {...panelOf(read, d?.glance)} /> }] },
    {
      variant: "full",
      panels: [
        {
          block: "history",
          title: "HLP value over time",
          summary: d?.history.data?.windows.week ? `${signedUsdText(d.history.data.windows.week.changeUsd)} over 7 days` : WAIT,
          node: <HistoryPanel {...panelOf(read, d?.history)} id="hlp-history" title="HLP value over time" suffix="value and gain" start="week" figures="noFlow" height={240} />,
        },
      ],
    },
    {
      variant: "halves",
      panels: [
        { block: "daily-results", title: "HLP on liquidation days", summary: dailySummary(daily.data?.results, "Daily result against what was liquidated"), node: <LiquidationDaysPanel read={daily} /> },
        { block: "daily-followers", title: "HLP followers and value", summary: dailySummary(daily.data?.followers, "Many leaving, or a few large ones"), node: <FollowersPanel read={daily} /> },
      ],
    },
    {
      variant: "full",
      panels: [
        {
          block: "composition",
          title: "Where the money sits",
          summary: d?.composition.data ? (d.composition.data.earnShare === null ? "Earn not read" : `${shareText(d.composition.data.earnShare)} lent in Earn`) : WAIT,
          node: <CompositionPanel {...panelOf(read, d?.composition)} />,
        },
      ],
    },
    {
      variant: "full",
      panels: [
        {
          block: "positions",
          title: "Positions held",
          summary: d?.positions.data ? `${usdText(d.positions.data.grossUsd)} gross in ${plural(d.positions.data.markets, "market")}` : WAIT,
          node: <HlpPositionsPanel {...panelOf(read, d?.positions)} nameOf={nameOf} all={all} loadingAll={loadingAll} onAll={setAll} />,
        },
      ],
    },
    {
      variant: "main-side",
      panels: [
        { block: "flows", title: "Deposits and withdrawals", summary: windows?.week ? `${signedUsdText(windows.week.netUsd)} net over 7 days` : WAIT, node: <FlowsPanel {...flows} windows={windows} window={window} onWindow={setWindow} /> },
        { block: "flows", key: "withdrawals", title: "Largest withdrawals", summary: windows?.[window] ? plural(windows[window].withdrawers.addresses, "address", "addresses") : WAIT, node: <WithdrawalsPanel {...flows} windows={windows} window={window} /> },
      ],
    },
    { variant: "full", panels: [{ block: "depositors", title: "Depositors", summary: d?.depositors.data ? listText(d.depositors.data) : WAIT, node: <DepositorsPanel {...panelOf(read, d?.depositors)} of="HLP" /> }] },
  ];
  return <VaultsShell read={read} notReady={hook.notReady} href="/vaults/hlp" subject="HLP" rows={rows} faq={HLP_FAQ} report={(data) => <HlpReport data={data} daily={daily.data} onRetry={read.refetch} />} />;
}

/** The HLP tab of the Vaults section, Screen and Report from one read. */
export function HlpPage({ initialView }: { initialView: ViewMode }) {
  return (
    <ViewModeProvider initial={initialView}>
      <Content />
    </ViewModeProvider>
  );
}
