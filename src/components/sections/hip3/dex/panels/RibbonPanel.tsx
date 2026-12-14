"use client";

import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { Ribbon, RibbonCell } from "@/components/socle/Ribbon";
import { compactCount, formatCount, formatPoints, formatRatio, formatUsdFigure, fullUsdParts } from "@/lib/formatters/numberFormatting";
import type { Hip3DexPage, Hip3DexRibbon } from "@/services/hip3";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { useBlocksPanel } from "../../../perpetuals/shared/useBlocksPanel";
import { hypeText, monthYear } from "../../dexs/labels";
import { dateText, pctText } from "../../shared/labels";
import { dexLabel } from "../labels";
import type { Hip3DexPageRead } from "../read";

const pick = (answer: Hip3DexPage) => [answer.ribbon, answer.identity];
const EXPECTED = ["hyperliquid", "hypedexer"] as const;

const usd = (value: number | null, reason: string) => (value === null ? <NoData reason={reason} /> : formatUsdFigure(value));
const perTrade = (value: number | null) => {
  if (value === null) return <NoData reason="Fees over trades: no trade in the window, or fees not read" />;
  const parts = fullUsdParts(value);
  return `${parts.whole}${parts.cents}`;
};

/** The six sizes of the DEX: 24 hour volume, open interest, markets, fees, stake and registrations. Every unknown figure is a dash with its reason; a halted DEX shows its real zeros. */
export function RibbonPanel({ read }: { read: Hip3DexPageRead }) {
  const state = useBlocksPanel(read, pick, EXPECTED);
  const answer = read.data;
  const ribbon: Hip3DexRibbon | null = answer?.ribbon.data ?? null;
  const identity = answer?.identity.data ?? null;
  const growth = answer?.settings.data?.growth ?? null;
  // Before the first answer the panel holds its place with the skeleton of the ribbon; once an answer is there and has no
  // ribbon, the page draws one line instead.
  if (!answer) return <Panel id="hip3-dex-now" title="DEX now" suffix="24h" flush skeleton="kpis" skeletonSize={6} {...state} />;
  if (!ribbon || !identity) return null;

  const halted = identity.status === "halted";
  const limitsOff = answer?.ribbon.reasons.includes("HIP3_LIMITS_OFF") ?? false;
  const noRegistry = answer?.ribbon.reasons.includes("HIP3_REGISTRY_NO_COPY") ?? false;
  const capReason = limitsOff ? "The open interest caps are switched off" : "The open interest cap of this DEX is not read";
  const stakeReason = noRegistry ? "The registry copy is missing: the stake of the deployer is not read" : "The stake of the deployer is not read";
  const share = ribbon.volumeShare;
  const used = ribbon.cap?.usedPct ?? null;
  const name = dexLabel(identity.dex, identity.fullName);
  const claim = halted
    ? `${name} is halted: none of its ${formatCount(identity.marketsListed)} listed markets trades, so its volume and open interest are zero.`
    : `${name} traded ${formatUsdFigure(ribbon.volumeUsd)} in 24 hours${share !== null ? `, ${pctText(share)} of HIP-3` : ""}, with ${formatUsdFigure(ribbon.oiUsd)} of open interest.`;
  const legend: string[] = [
    ...(ribbon.stake?.stale ? [`Stake read ${dateText(ribbon.stake.readAt)}, older than the registry's limit`] : []),
    ...(ribbon.feesMarkets < identity.marketsListed ? [`Fees cover ${formatCount(ribbon.feesMarkets)} of ${formatCount(identity.marketsListed)} markets`] : []),
  ];

  return (
    <Panel
      id="hip3-dex-now"
      title="DEX now"
      suffix="24h"
      flush
      skeleton="kpis"
      skeletonSize={6}
      capture={{ filename: `hip3-dex-${identity.dex}`, claim }}
      legend={legend.length > 0 ? <Legend items={legend.map((label) => ({ label }))} /> : undefined}
      {...state}
    >
      <Ribbon count={6}>
        <RibbonCell
          label="Volume"
          value={usd(ribbon.volumeUsd, "The volume of this DEX is not read")}
          split={share !== null && share > 0 ? [{ value: share * 100, tone: "hip3" }, { value: Math.max(0, 100 - share * 100), tone: "muted" }] : undefined}
          lines={[
            { label: "Of HIP-3", value: share === null ? <NoData reason="The HIP-3 total is not read" /> : pctText(share) },
            halted ? { label: "Status", value: "Halted" } : { label: "Rank", value: ribbon.rank === null ? <NoData reason="The rank among the active DEXs is not read" /> : `#${ribbon.rank.position} of ${ribbon.rank.of}` },
            ...(halted ? [] : [{ label: "Volume / OI", value: ribbon.volumeOverOi === null ? <NoData reason="No open interest to divide by" /> : formatRatio(ribbon.volumeOverOi) }]),
          ]}
        />
        <RibbonCell
          label="Open interest"
          value={usd(ribbon.oiUsd, "The open interest of this DEX is not read")}
          split={used !== null ? [{ value: used, tone: "hip3" }, { value: Math.max(0, 100 - used), tone: "muted" }] : undefined}
          lines={[
            { label: "Cap", value: ribbon.cap === null ? <NoData reason={capReason} /> : formatUsdFigure(ribbon.cap.totalUsd) },
            { label: "Cap used", value: used === null ? <NoData reason={ribbon.cap === null ? capReason : "The cap of this DEX is 0"} /> : pctText(used / 100) },
            { label: "Room left", value: ribbon.cap?.roomUsd == null ? <NoData reason={capReason} /> : formatUsdFigure(ribbon.cap.roomUsd) },
          ]}
        />
        <RibbonCell
          label="Live markets"
          value={formatCount(identity.marketsLive)}
          split={identity.marketsListed > 0 ? [{ value: identity.marketsLive, tone: "hip3" }, { value: identity.marketsHalted, tone: "muted" }] : undefined}
          lines={[
            { label: "Listed", value: formatCount(identity.marketsListed) },
            { label: "Halted", value: formatCount(identity.marketsHalted) },
            { label: "Growth mode", value: growth === null || growth.share === null ? <NoData reason="The growth mode of the markets is not read" /> : pctText(growth.share) },
          ]}
        />
        <RibbonCell
          label="Fees"
          value={usd(ribbon.feesUsd, "The fees of this DEX are not read")}
          lines={[
            { label: "Trades", value: ribbon.trades === null ? <NoData reason="The trades of this DEX are not read" /> : compactCount(ribbon.trades) },
            { label: "Fee rate", value: ribbon.feeRateBp === null ? <NoData reason={halted ? "A halted DEX has no volume to divide by" : "Fees over volume is not read"} /> : `${formatPoints(ribbon.feeRateBp)} bp` },
            { label: "Per trade", value: perTrade(ribbon.feesPerTradeUsd) },
          ]}
        />
        <RibbonCell
          label="Stake, HYPE"
          value={ribbon.stake === null ? <NoData reason={stakeReason} /> : hypeText(ribbon.stake.delegatedHype, 2)}
          lines={[
            { label: "Required", value: ribbon.stake === null ? <NoData reason={stakeReason} /> : hypeText(ribbon.stake.requiredHype) },
            { label: "Leaving", value: ribbon.stake === null ? <NoData reason={stakeReason} /> : hypeText(ribbon.stake.pendingWithdrawalHype) },
            { label: "Deposit", value: ribbon.netDepositUsd === null ? <NoData reason={stakeReason} /> : formatUsdFigure(ribbon.netDepositUsd) },
          ]}
        />
        <RibbonCell
          label="Registrations"
          value={ribbon.registrations === null ? <NoData reason="The registrations of this DEX are not read" /> : formatCount(ribbon.registrations.registered)}
          lines={
            ribbon.registrations === null
              ? undefined
              : [
                  { label: "Failed", value: formatCount(ribbon.registrations.failed) },
                  { label: "Last 30 days", value: formatCount(ribbon.registrations.last30d.registered) },
                  { label: "First", value: ribbon.registrations.firstAt === null ? <NoData reason="No market is on record as registered" /> : <span title={dateText(ribbon.registrations.firstAt)}>{monthYear(ribbon.registrations.firstAt)}</span> },
                ]
          }
        />
      </Ribbon>
    </Panel>
  );
}
