"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { PanelStack } from "@/components/socle/PanelRow";
import type { PanelView } from "@/components/socle/panel-view";
import { usePanelView } from "@/components/socle/PanelView";
import { PhoneFold, useIsPhone } from "@/components/socle/PhoneFold";
import { StatusLine } from "@/components/socle/StatusLine";
import type { ViewMode } from "@/components/socle/view-mode";
import { ViewModeProvider } from "@/components/socle/ViewMode";
import { useVault, type VaultDetails, type VaultRead, type VaultWindow } from "@/services/vaults";
import { useReadState } from "../../perpetuals/shared/read";
import { HLP_HREF, USER_VAULTS_HREF } from "../shared/bits";
import { listText } from "../shared/columns";
import { countText, plural, signedUsdText, stampText, usdText } from "../shared/format";
import { panelOf } from "../shared/panel";
import { DepositorsPanel } from "../shared/panels/DepositorsPanel";
import { FlowsPanel, moved, WithdrawalsPanel } from "../shared/panels/FlowsPanel";
import { HistoryPanel } from "../shared/panels/HistoryPanel";
import { Key } from "../shared/ink";
import { useTwinPart } from "../shared/Twin";
import { VaultsHeader, VaultsShell, type PanelRowEntry } from "../shared/VaultsShell";
import { DaysPanel } from "./DaysPanel";
import { VAULT_FAQ } from "./faq";
import { DrawdownPanel, LedgerPanel, MovedPanel, NowPanel, POSITIONS_TITLE, SameLeaderPanel, TermsPanel, VaultPositionsPanel } from "./panels";
import { VaultLead } from "./VaultLead";
import { VaultReport } from "./VaultReport";

const WAIT = "Loading";
const LINK = "focus-ring rounded-[2px] font-medium text-text-primary underline decoration-text-tertiary underline-offset-[3px] hover:text-brand";
/** A block that is not a panel of its own in every view: the name the freshness line gives it. */
const NAMES = { sameLeader: "Same leader" };
const QUEUED = ["history", "drawdown", "terms", "depositors", "positions", "flows"] as const;

/** An address that has no page of its own: one line that says what it is and where to go. */
function VaultMessage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <>
      <VaultsHeader href={USER_VAULTS_HREF} />
      <PanelStack>
        <VaultLead identity={null} />
        <StatusLine title={title}>{children}</StatusLine>
      </PanelStack>
    </>
  );
}

const SEARCH = (
  <Link href={USER_VAULTS_HREF} className={LINK}>
    Search the user vaults
  </Link>
);

function NoVault({ read, address }: { read: Exclude<VaultRead, { kind: "user" }>; address: string }) {
  if (read.kind === "hlp" || read.kind === "inner") {
    return (
      <VaultMessage title={read.kind === "hlp" ? "This address is HLP" : "This address is an inner vault of HLP"}>
        {read.kind === "hlp" ? "The vault of the protocol has its own tab: " : "Its value is part of HLP and is shown there: "}
        <Link href={HLP_HREF} className={LINK}>
          open HLP
        </Link>
        .
      </VaultMessage>
    );
  }
  if (read.kind === "unknown") {
    return (
      <VaultMessage title="No vault at this address">
        <span className="mono [overflow-wrap:anywhere]">{address}</span> is not in the public list of vaults of Hyperliquid. A vault created in the last hours may not be listed yet. {SEARCH}.
      </VaultMessage>
    );
  }
  return (
    <VaultMessage title={address === "" ? "No address given" : "This is not an address"}>
      A vault is found by its address: 0x and 40 characters. {SEARCH}.
    </VaultMessage>
  );
}

function Vault({ address }: { address: string }) {
  const [window, setWindow] = useState<VaultWindow>("month");
  const hook = useVault(address);
  const part = useTwinPart("table");
  const inTables = usePanelView() === "tables";
  const phone = useIsPhone();
  const vault = hook.data?.kind === "user" ? hook.data.vault : null;
  const read = useReadState<VaultDetails>({ ...hook, data: vault });
  if (hook.data && hook.data.kind !== "user") return <NoVault read={hook.data} address={address} />;

  const d = vault;
  const identity = d?.identity.data ?? null;
  const closed = identity?.closed ?? false;
  const flows = panelOf(read, d?.flows);
  const windows = d?.flows.data?.windows ?? null;
  // A vault nobody entered or left for thirty days: one line, not two empty panels.
  const quiet = windows !== null && !moved(windows.day) && !moved(windows.week) && !moved(windows.month);
  const gap = d?.flows.data?.seriesNetUsd[window] ?? null;
  const history = d?.history.data ?? null;
  const other = d?.sameLeader.data ?? null;

  // Alone, the vault of a leader is one line under its terms.
  const single = other !== null && other.open.vaults + other.closed.vaults === 0;
  const terms = (
    <PhoneFold title="Terms" summary={d?.terms.data ? `Lock-up ${plural(d.terms.data.lockupDays, "day")}` : WAIT}>
      <TermsPanel {...panelOf(read, d?.terms)} identity={identity} />
    </PhoneFold>
  );
  const sameLeader = single ? (
    <SameLeaderPanel {...panelOf(read, d?.sameLeader)} />
  ) : (
    <PhoneFold title="Same leader" summary={other ? plural(other.open.vaults, "other open vault") : WAIT}>
      <SameLeaderPanel {...panelOf(read, d?.sameLeader)} />
    </PhoneFold>
  );
  // In Tables the short lists go two a row: what moved the value beside the terms, the other vaults of the leader beside the ledger.
  const split = inTables && !single;
  // About as many entries of the ledger as its neighbour has lines.
  const entries = split && !phone ? Math.min(10, Math.max(6, (other?.open.vaults ?? 0) + 2)) : 10;

  const rows: PanelRowEntry[] = [
    { variant: "full", panels: [{ block: "identity", kind: "figures", title: "The vault now", summary: WAIT, node: <NowPanel {...panelOf(read, d?.identity)} history={history} /> }] },
    {
      variant: "halves",
      panels: [
        {
          block: "history",
          kind: "chart",
          title: "Value over time",
          summary: identity ? usdText(identity.valueUsd) : WAIT,
          // A closed vault stopped moving: it opens on its whole life.
          node: <HistoryPanel key={closed ? "closed" : "open"} {...panelOf(read, d?.history)} id="vault-history" title="Value over time" start={closed ? "allTime" : "month"} figures="level" withGain height={260} />,
        },
        { block: "drawdown", kind: "chart", title: "Drawdown", summary: d?.drawdown.data ? `Largest fall ${usdText(d.drawdown.data.largestFallUsd)}` : WAIT, node: <DrawdownPanel {...panelOf(read, d?.drawdown)} /> },
      ],
    },
    {
      variant: "halves",
      panels: [
        { block: "history", key: "moved", kind: "mixed", size: "medium", ownHeight: true, title: "What moved the value", summary: history?.windows.month ? `${signedUsdText(history.windows.month.gainUsd)} gain over 30 days` : WAIT, node: <MovedPanel {...panelOf(read, d?.history)} drawdown={d?.drawdown.data ?? null} /> },
        {
          block: "terms",
          kind: "table",
          size: "medium",
          ownHeight: true,
          // Two folds of its own on a phone: the terms, and the other vaults of the leader.
          isLine: true,
          title: "Terms",
          summary: "",
          node: split ? terms : (
            <div className="flex min-w-0 flex-1 flex-col gap-3">
              {terms}
              {sameLeader}
            </div>
          ),
        },
      ],
    },
    { variant: "full", panels: [{ block: "history", key: "days", kind: "chart", title: "Steady, or a few lucky days?", summary: "The gain of each day over 30 days", node: <DaysPanel {...panelOf(read, d?.history)} /> }] },
    { variant: "full", panels: [{ block: "positions", kind: "mixed", size: part === "chart" && d?.positions.data?.total !== 0 ? "medium" : "wide", isLine: d?.positions.data?.total === 0, title: POSITIONS_TITLE[part], summary: d?.positions.data ? plural(d.positions.data.total, "position") : WAIT, node: <VaultPositionsPanel {...panelOf(read, d?.positions)} /> }] },
    { variant: "full", panels: [{ block: "depositors", kind: "table", title: "Depositors", summary: d?.depositors.data ? listText(d.depositors.data) : WAIT, node: <DepositorsPanel {...panelOf(read, d?.depositors)} of="the vault" /> }] },
    quiet
      ? { variant: "full", panels: [{ block: "flows", kind: "mixed", isLine: true, title: "Deposits and withdrawals", summary: "None over 30 days", node: <StatusLine title="Deposits and withdrawals: none">{`Nobody deposited and nobody withdrew over 30 days, read ${stampText(d?.flows.readAt ?? 0)}.`}</StatusLine> }] }
      : {
          variant: "halves",
          panels: [
            {
              block: "flows",
              kind: "mixed",
              size: "medium",
              title: "Deposits and withdrawals",
              summary: windows?.month ? `${signedUsdText(windows.month.netUsd)} net over 30 days` : WAIT,
              node: <FlowsPanel {...flows} windows={windows} window={window} onWindow={setWindow} note={gap === null ? undefined : <Key>{`The value series gives a net flow of ${signedUsdText(gap)} for this window`}</Key>} />,
            },
            { block: "flows", key: "withdrawals", kind: "table", size: "medium", title: "Largest withdrawals", summary: windows?.[window] ? plural(windows[window].withdrawers.addresses, "address", "addresses") : WAIT, node: <WithdrawalsPanel {...flows} windows={windows} window={window} bars /> },
          ],
        },
    {
      variant: "full",
      panels: [
        ...(split ? [{ block: "sameLeader", kind: "table" as const, size: "medium" as const, ownHeight: true, isLine: true, title: "Same leader", summary: "", node: sameLeader }] : []),
        { block: "flows", key: "ledger", kind: "table", size: split ? "medium" : "wide", ownHeight: true, title: "Ledger", summary: d?.flows.data ? `${countText(d.flows.data.events.total)} entries` : WAIT, node: <LedgerPanel {...panelOf(read, d?.flows)} shown={entries} /> },
      ],
    },
  ];
  const lead = (
    <>
      <VaultLead identity={identity} />
      {hook.queued && <StatusLine title="First reading of this vault under way">Its other panels wait for their turn at Hyperliquid. The page asks again every 10 seconds.</StatusLine>}
    </>
  );
  return (
    <VaultsShell read={read} notReady={hook.notReady} href={USER_VAULTS_HREF} subject="This vault" lead={lead} silent={hook.queued ? QUEUED : []} names={NAMES} rows={rows} faq={VAULT_FAQ} report={(data) => <VaultReport data={data} onRetry={read.refetch} />} />
  );
}

/** The page of one vault, open or closed, Screen and Report from one read. */
export function VaultPage({ address, initialView, initialShow }: { address: string; initialView: ViewMode; initialShow: PanelView }) {
  return (
    <ViewModeProvider initial={initialView} show={initialShow}>
      <Vault key={address} address={address} />
    </ViewModeProvider>
  );
}
