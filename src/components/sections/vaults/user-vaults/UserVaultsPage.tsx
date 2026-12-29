"use client";

import { useCallback } from "react";
import type { ViewMode } from "@/components/socle/view-mode";
import { ViewModeProvider } from "@/components/socle/ViewMode";
import { useUserVaults, type UserVaultsQuery } from "@/services/vaults";
import { useIsPhone } from "../../perpetuals/shared/checkup/PhoneFold";
import { useReadState } from "../../perpetuals/shared/read";
import { countText, daysText, plural, shareText, signedUsdText } from "../shared/format";
import { panelOf } from "../shared/panel";
import { VaultsShell, type PanelRowEntry } from "../shared/VaultsShell";
import { cohortTotals, shareOf } from "./cohorts";
import { CohortsPanel } from "./CohortsPanel";
import { USER_VAULTS_FAQ } from "./faq";
import { AgesPanel, LeadersPanel, LeaderSharesPanel, ReadPanel, UserGainsPanel, UserGlancePanel } from "./panels";
import { TABLE_ID, TablePanel } from "./TablePanel";
import { UserVaultsReport } from "./UserVaultsReport";
import { useTableQuery } from "./useTableQuery";

const WAIT = "Loading";

function Content() {
  // On a phone the table is folded away: its filters are changed in it, not from another panel.
  const phone = useIsPhone();
  const table = useTableQuery();
  const hook = useUserVaults(table.query);
  const read = useReadState(hook);
  const d = read.data;
  const { set } = table;
  /** A row of another panel becomes the only filter of the table, and the table comes into view. */
  const pick = useCallback(
    (change: Partial<UserVaultsQuery>) => {
      set({ size: null, age: null, deposits: null, leader: null, ...change });
      document.getElementById(TABLE_ID)?.scrollIntoView({ behavior: "smooth", block: "start" });
    },
    [set]
  );
  const opened = d?.cohorts.data ? cohortTotals(d.cohorts.data.quarters) : null;
  const floor = d?.gains.data?.floors.find((row) => row.floorUsd === 10_000);
  const rows: PanelRowEntry[] = [
    { variant: "full", panels: [{ block: "glance", title: "User vaults at a glance", summary: WAIT, node: <UserGlancePanel {...panelOf(read, d?.glance)} /> }] },
    { variant: "full", panels: [{ block: "read", title: "The largest vaults", summary: d?.read.data ? `${plural(d.read.data.set.read, "vault")} read, ${signedUsdText(d.read.data.windows.month.gain.netUsd)} gain over 30 days` : WAIT, node: <ReadPanel {...panelOf(read, d?.read)} /> }] },
    {
      variant: "halves",
      panels: [
        { block: "ages", title: "Vault age", summary: d?.glance.data ? `Median ${daysText(d.glance.data.medianAgeDays)}` : WAIT, node: <AgesPanel {...panelOf(read, d?.ages)} onPick={phone ? undefined : (age) => pick({ age })} /> },
        { block: "leaderShares", title: "Leader share", summary: d?.leaderShares.data ? `Over half in ${countText(d.leaderShares.data.overHalf.vaults)} of ${countText(d.leaderShares.data.read)} vaults` : WAIT, node: <LeaderSharesPanel {...panelOf(read, d?.leaderShares)} /> },
      ],
    },
    { variant: "full", panels: [{ block: "cohorts", title: "What became of the vaults", summary: opened ? `${shareText(shareOf(opened.closed, opened.opened))} of ${countText(opened.opened)} are closed` : WAIT, node: <CohortsPanel {...panelOf(read, d?.cohorts)} /> }] },
    { variant: "full", panels: [{ block: "table", title: "All user vaults", summary: d?.table.data ? `${countText(d.table.data.openMatches)} open, search and filters` : WAIT, node: <TablePanel {...panelOf(read, d?.table)} table={table} isCurrent={hook.isCurrent} hasFailed={hook.hasFailed} /> }] },
    {
      variant: "halves",
      panels: [
        { block: "gains", title: "Gain since creation", summary: floor ? `${countText(floor.gained.vaults)} gained, ${countText(floor.lost.vaults)} lost, $10K or more` : WAIT, node: <UserGainsPanel {...panelOf(read, d?.gains)} /> },
        { block: "leaders", title: "Leaders with several vaults", summary: d?.leaders.data ? `${plural(d.leaders.data.several.leaders, "address", "addresses")}` : WAIT, node: <LeadersPanel {...panelOf(read, d?.leaders)} onPick={phone ? undefined : (leader) => pick({ leader })} /> },
      ],
    },
  ];
  return <VaultsShell read={read} notReady={hook.notReady} href="/vaults/user-vaults" subject="The user vaults" rows={rows} faq={USER_VAULTS_FAQ} report={(data) => <UserVaultsReport data={data} onRetry={read.refetch} />} />;
}

/** The User vaults tab of the Vaults section, Screen and Report from one read. */
export function UserVaultsPage({ initialView }: { initialView: ViewMode }) {
  return (
    <ViewModeProvider initial={initialView}>
      <Content />
    </ViewModeProvider>
  );
}
