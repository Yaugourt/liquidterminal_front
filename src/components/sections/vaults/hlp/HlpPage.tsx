"use client";

import { useMemo, useState } from "react";
import type { PanelView } from "@/components/socle/panel-view";
import { usePanelView } from "@/components/socle/PanelView";
import { StatusLine } from "@/components/socle/StatusLine";
import type { ViewMode } from "@/components/socle/view-mode";
import { ViewModeProvider } from "@/components/socle/ViewMode";
import { useVaultsHlp, type VaultsHlp, type VaultWindow } from "@/services/vaults";
import { HLP_DAILY_REASON, useHlpDaily } from "@/services/vaults/hlp-daily";
import { useReadState } from "../../perpetuals/shared/read";
import { listText } from "../shared/columns";
import { plural, shareText, signedUsdText, usdText } from "../shared/format";
import { panelOf } from "../shared/panel";
import { DepositorsPanel } from "../shared/panels/DepositorsPanel";
import { FlowsPanel, WithdrawalsPanel } from "../shared/panels/FlowsPanel";
import { HistoryPanel } from "../shared/panels/HistoryPanel";
import { VaultsShell, type PanelRowEntry } from "../shared/VaultsShell";
import { dailySummary, FollowersPanel, LiquidationDaysPanel } from "./DailyPanels";
import { DayResultPanel } from "./DayResultPanel";
import { noDays, noLiquidationDays } from "./daily";
import { HLP_FAQ } from "./faq";
import { HlpReport } from "./HlpReport";
import { accountNames } from "./labels";
import { FallFigures, FallNote, FallPanel, LeaversPanel, NO_LEAVERS, ValueGainPanel } from "./MoneyPanels";
import { fallsOf, leaversOf } from "./money";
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
  // The followers are not counted until a switch of the service is on: one line says so, an empty panel would leave a hole beside its neighbour.
  const followersOff = daily.data?.followers.reasons.includes(HLP_DAILY_REASON.OFF) ?? false;
  const month = d?.history.data?.windows.month ?? null;
  // In Tables the falls have no panel of their own: their figures stand over the four windows.
  const view = usePanelView();
  const tables = view === "tables";
  // In Charts the parts of HLP are their gains over 30 days: the panel is named after what it then shows.
  const charts = view === "charts";
  const falls = d?.history.data ? fallsOf(d.history.data) : null;
  const rows: PanelRowEntry[] = [
    { variant: "full", panels: [{ block: "glance", kind: "figures", title: "HLP at a glance", summary: WAIT, node: <HlpGlancePanel {...panelOf(read, d?.glance)} /> }] },
    {
      variant: "full",
      panels: [
        {
          block: "history",
          kind: "mixed",
          // One line of a chart needs the width; four rows of a table share it with the days.
          size: tables ? "medium" : "wide",
          ownHeight: true,
          title: "HLP value over time",
          summary: d?.history.data?.windows.week ? `${signedUsdText(d.history.data.windows.week.changeUsd)} over 7 days` : WAIT,
          node: <HistoryPanel {...panelOf(read, d?.history)} id="hlp-history" title="HLP value over time" suffix="value and gain" start="week" figures="noFlow" height={240} inTables={falls ? { figures: <FallFigures falls={falls} />, note: <FallNote falls={falls} /> } : undefined} />,
        },
      ],
    },
    {
      variant: "halves",
      panels: [
        { block: "daily-results", key: "days", kind: "mixed", size: "medium", ownHeight: true, title: "Does HLP earn every day?", summary: dailySummary(daily.data?.results, "The result of each closed day"), nothing: noDays(daily.data?.results), node: <DayResultPanel read={daily} /> },
        { block: "daily-results", kind: "chart", title: "HLP on liquidation days", summary: dailySummary(daily.data?.results, "Daily result against what was liquidated"), nothing: noLiquidationDays(daily.data?.results), node: <LiquidationDaysPanel read={daily} /> },
      ],
    },
    {
      variant: "halves",
      panels: [
        { block: "history", key: "value-gain", kind: "chart", title: "Does HLP grow by earning, or by deposits?", summary: d?.history.data?.windows.allTime ? `${signedUsdText(d.history.data.windows.allTime.gainUsd)} gained since creation` : WAIT, node: <ValueGainPanel {...panelOf(read, d?.history)} /> },
        { block: "history", key: "falls", kind: "chart", title: "How far did HLP fall from its best?", summary: "Its gain under its highest point", node: <FallPanel {...panelOf(read, d?.history)} /> },
      ],
    },
    {
      variant: "full",
      panels: [
        {
          block: "composition",
          kind: "mixed",
          // The bars read well at half a page, beside the withdrawals; the table needs the width.
          size: charts ? "medium" : "wide",
          title: charts ? "Which part of HLP earned?" : "Where the money sits",
          summary: charts
            ? month ? `${signedUsdText(month.gainUsd)} for HLP over 30 days` : WAIT
            : d?.composition.data ? (d.composition.data.earnShare === null ? "Earn not read" : `${shareText(d.composition.data.earnShare)} lent in Earn`) : WAIT,
          node: <CompositionPanel {...panelOf(read, d?.composition)} hlpGainUsd={month?.gainUsd ?? null} />,
        },
      ],
    },
    {
      variant: "full",
      panels: [
        { block: "flows", key: "leavers", kind: "chart", title: "Many leaving, or a few large ones?", summary: windows?.month ? `${plural(windows.month.withdrawals, "withdrawal")} over 30 days` : WAIT, nothing: windows && !leaversOf(windows.month) ? NO_LEAVERS : null, node: <LeaversPanel {...flows} windows={windows} /> },
      ],
    },
    {
      variant: "full",
      panels: [
        {
          block: "positions",
          kind: "table",
          title: "Positions held",
          summary: d?.positions.data ? `${usdText(d.positions.data.grossUsd)} gross in ${plural(d.positions.data.markets, "market")}` : WAIT,
          node: <HlpPositionsPanel {...panelOf(read, d?.positions)} nameOf={nameOf} all={all} loadingAll={loadingAll} onAll={setAll} />,
        },
      ],
    },
    {
      variant: "main-side",
      panels: [
        { block: "flows", kind: "mixed", size: "medium", title: "Deposits and withdrawals", summary: windows?.week ? `${signedUsdText(windows.week.netUsd)} net over 7 days` : WAIT, node: <FlowsPanel {...flows} windows={windows} window={window} onWindow={setWindow} /> },
        { block: "flows", key: "withdrawals", kind: "table", size: "medium", title: "Largest withdrawals", summary: windows?.[window] ? plural(windows[window].withdrawers.addresses, "address", "addresses") : WAIT, node: <WithdrawalsPanel {...flows} windows={windows} window={window} /> },
      ],
    },
    { variant: "full", panels: [{ block: "depositors", kind: "table", title: "Depositors", summary: d?.depositors.data ? listText(d.depositors.data) : WAIT, node: <DepositorsPanel {...panelOf(read, d?.depositors)} of="HLP" /> }] },
    {
      variant: "full",
      panels: [
        followersOff
          ? { block: "daily-followers", kind: "chart", size: "wide", isLine: true, title: "HLP followers and value", summary: "", node: <StatusLine title="HLP followers and value: not collected yet">The number of depositors day by day is not read. The withdrawals of each day are in the ledger, above.</StatusLine> }
          : { block: "daily-followers", kind: "chart", size: "wide", title: "HLP followers and value", summary: dailySummary(daily.data?.followers, "Many leaving, or a few large ones"), node: <FollowersPanel read={daily} /> },
      ],
    },
  ];
  return <VaultsShell read={read} notReady={hook.notReady} href="/vaults/hlp" subject="HLP" rows={rows} faq={HLP_FAQ} report={(data) => <HlpReport data={data} daily={daily.data} onRetry={read.refetch} />} />;
}

/** The HLP tab of the Vaults section, Screen and Report from one read. */
export function HlpPage({ initialView, initialShow }: { initialView: ViewMode; initialShow: PanelView }) {
  return (
    <ViewModeProvider initial={initialView} show={initialShow}>
      <Content />
    </ViewModeProvider>
  );
}
