"use client";

import { useCallback } from "react";
import type { PanelView } from "@/components/socle/panel-view";
import { usePanelShows } from "@/components/socle/PanelView";
import type { ViewMode } from "@/components/socle/view-mode";
import { ViewModeProvider } from "@/components/socle/ViewMode";
import { useReadVaults, useUserVaults, type UserVaultsQuery } from "@/services/vaults";
import { useIsPhone } from "../../perpetuals/shared/checkup/PhoneFold";
import { useReadState } from "../../perpetuals/shared/read";
import { countText, daysText, plural, shareText, signedUsdText } from "../shared/format";
import { panelOf } from "../shared/panel";
import { useTwinPart } from "../shared/Twin";
import { VaultsShell, type PanelRowEntry } from "../shared/VaultsShell";
import { cohortTotals, shareOf } from "./cohorts";
import { CohortsPanel } from "./CohortsPanel";
import { ConcentrationPanel } from "./ConcentrationPanel";
import { USER_VAULTS_FAQ } from "./faq";
import { floorAt } from "./gains";
import { AgesPanel, LeadersPanel, LeaderSharesPanel, ReadPanel, TWIN_TITLES, UserGainsPanel, UserGlancePanel } from "./panels";
import { READ_VAULTS_QUERY } from "./read-vaults";
import { AgeReturnPanel, LeaderReturnPanel } from "./ReturnPanels";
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
  // Every vault read, whatever the filters of the table: asked once for the two drawings, and only while they are on screen.
  const each = useReadState(useReadVaults(READ_VAULTS_QUERY, usePanelShows("chart")));
  const part = useTwinPart("table");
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
  const gains = floorAt(d?.gains.data ?? null);
  // An older service does not give the curve: the cohorts then take the whole row.
  const hasCurve = !d?.glance.data || d.glance.data.concentration !== undefined;
  const perVault = d?.read.data ? `${plural(d.read.data.set.read, "vault")}, 30 days` : WAIT;
  const rows: PanelRowEntry[] = [
    { variant: "full", panels: [{ block: "glance", kind: "figures", title: "User vaults at a glance", summary: WAIT, node: <UserGlancePanel {...panelOf(read, d?.glance)} /> }] },
    { variant: "full", panels: [{ block: "read", kind: "figures", title: "The largest vaults", summary: d?.read.data ? `${plural(d.read.data.set.read, "vault")} read, ${signedUsdText(d.read.data.windows.month.gain.netUsd)} gain over 30 days` : WAIT, node: <ReadPanel {...panelOf(read, d?.read)} /> }] },
    {
      variant: "halves",
      panels: [
        { block: "ages", kind: "mixed", size: "medium", title: TWIN_TITLES.ages[part], summary: d?.glance.data ? `Median ${daysText(d.glance.data.medianAgeDays)}` : WAIT, node: <AgesPanel {...panelOf(read, d?.ages)} onPick={phone ? undefined : (age) => pick({ age })} /> },
        { block: "leaderShares", kind: "mixed", size: "medium", title: TWIN_TITLES.shares[part], summary: d?.leaderShares.data ? `Over half in ${countText(d.leaderShares.data.overHalf.vaults)} of ${countText(d.leaderShares.data.read)} vaults` : WAIT, node: <LeaderSharesPanel {...panelOf(read, d?.leaderShares)} /> },
      ],
    },
    {
      variant: "halves",
      panels: [
        { block: "cohorts", kind: "chart", title: "What became of the vaults", summary: opened ? `${shareText(shareOf(opened.closed, opened.opened))} of ${countText(opened.opened)} are closed` : WAIT, node: <CohortsPanel {...panelOf(read, d?.cohorts)} /> },
        ...(hasCurve ? [{ block: "glance", key: "concentration", kind: "chart" as const, title: "How few vaults hold the money?", summary: d?.glance.data ? `Top 10: ${shareText(d.glance.data.topTen.share)} of the value` : WAIT, node: <ConcentrationPanel {...panelOf(read, d?.glance)} /> }] : []),
      ],
    },
    {
      variant: "halves",
      panels: [
        { block: "table", key: "leader-return", kind: "chart", title: "Does the leader's own money help?", summary: perVault, node: <LeaderReturnPanel {...panelOf(each, each.data?.table)} /> },
        { block: "table", key: "age-return", kind: "chart", title: "Do older vaults do better?", summary: perVault, node: <AgeReturnPanel {...panelOf(each, each.data?.table)} /> },
      ],
    },
    { variant: "full", panels: [{ block: "table", kind: "table", title: "All user vaults", summary: d?.table.data ? `${countText(d.table.data.openMatches)} open, search and filters` : WAIT, node: <TablePanel {...panelOf(read, d?.table)} table={table} isCurrent={hook.isCurrent} hasFailed={hook.hasFailed} /> }] },
    {
      variant: "halves",
      panels: [
        { block: "gains", kind: "mixed", size: "medium", title: TWIN_TITLES.gains[part], summary: gains ? `${countText(gains.gained.vaults)} of ${plural(gains.vaults, "open vault")} gained, ${countText(gains.lost.vaults)} lost` : WAIT, node: <UserGainsPanel {...panelOf(read, d?.gains)} closed={opened?.closed ?? null} /> },
        { block: "leaders", kind: "mixed", size: "medium", title: TWIN_TITLES.leaders[part], summary: d?.leaders.data ? `${plural(d.leaders.data.several.leaders, "address", "addresses")}` : WAIT, node: <LeadersPanel {...panelOf(read, d?.leaders)} onPick={phone ? undefined : (leader) => pick({ leader })} /> },
      ],
    },
  ];
  return <VaultsShell read={read} notReady={hook.notReady} href="/vaults/user-vaults" subject="The user vaults" rows={rows} faq={USER_VAULTS_FAQ} report={(data) => <UserVaultsReport data={data} onRetry={read.refetch} />} />;
}

/** The User vaults tab of the Vaults section, Screen and Report from one read. */
export function UserVaultsPage({ initialView, initialShow }: { initialView: ViewMode; initialShow: PanelView }) {
  return (
    <ViewModeProvider initial={initialView} show={initialShow}>
      <Content />
    </ViewModeProvider>
  );
}
