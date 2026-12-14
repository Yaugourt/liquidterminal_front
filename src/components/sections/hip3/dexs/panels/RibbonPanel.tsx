"use client";

import { useMemo } from "react";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { Ribbon, RibbonCell } from "@/components/socle/Ribbon";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { Hip3Dexs, Hip3DexsRibbon } from "@/services/hip3";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { useBlocksPanel } from "../../../perpetuals/shared/useBlocksPanel";
import { pctText } from "../../shared/labels";
import { hypeText, joinNames } from "../labels";
import { deployerRows, deployerSplit, stakeFigures, statusByDex } from "../model";
import type { Hip3DexsRead } from "../read";

const pick = (answer: Hip3Dexs) => [answer.ribbon, answer.growth, answer.stake];
const EXPECTED = ["hyperliquid"] as const;
const share = (part: number, whole: number) => (whole > 0 ? pctText(part / whole) : undefined);

/**
 * The registry in five numbers: how many DEXs, how many deployers, how much HYPE stands behind them, how full the
 * fullest cap is and how much of the live markets is in growth mode. The figures come from the ribbon; the split
 * lines under them come from the growth and stake blocks, and a line whose block was not read is left out, not zeroed.
 */
export function RibbonPanel({ read }: { read: Hip3DexsRead }) {
  const state = useBlocksPanel(read, pick, EXPECTED);
  const answer = read.data;
  const ribbon: Hip3DexsRibbon | null = answer?.ribbon.data ?? null;
  const growth = answer?.growth.data ?? null;
  const stake = answer?.stake.data ?? null;
  const status = useMemo(() => statusByDex(answer?.registry.data?.rows ?? []), [answer]);
  const deployers = useMemo(() => (stake ? deployerRows(stake, status) : null), [stake, status]);
  const stakes = useMemo(() => (stake && deployers ? stakeFigures(stake, deployers) : null), [stake, deployers]);
  const split = deployers ? deployerSplit(deployers) : null;

  if (!ribbon) return null;
  const totalDexes = ribbon.dexes.active + ribbon.dexes.halted;
  const [first, second] = ribbon.fullestCaps ?? [];
  const growthMarkets = growth ? growth.total.growth.markets : null;
  const standardMarkets = growth ? growth.total.standard.markets : null;
  const live = growthMarkets !== null && standardMarkets !== null ? growthMarkets + standardMarkets : null;
  const stakeRead = ribbon.deployersWithStake !== null && ribbon.deployersDistinct !== null ? `Stake read for ${formatCount(ribbon.deployersWithStake)} of ${formatCount(ribbon.deployersDistinct)} deployers` : null;
  const legend: string[] = [
    ...(stakeRead !== null && ribbon.deployersWithStake !== ribbon.deployersDistinct ? [stakeRead] : []),
    ...(split?.severalDexes ? [`${joinNames(split.severalDexes)} share one deployer`] : []),
  ];
  const claim = first
    ? `HIP-3 registers ${formatCount(totalDexes)} DEXs${ribbon.deployersDistinct !== null ? ` under ${formatCount(ribbon.deployersDistinct)} deployers` : ""}: ${formatCount(ribbon.dexes.active)} trade and ${formatCount(ribbon.dexes.halted)} are halted. ${first.dex} has used ${pctText(first.usedPct / 100)} of its open interest cap.`
    : `HIP-3 registers ${formatCount(totalDexes)} DEXs: ${formatCount(ribbon.dexes.active)} trade and ${formatCount(ribbon.dexes.halted)} are halted.`;

  return (
    <Panel
      id="hip3-dexs-registry"
      title="DEX registry"
      suffix="HIP-3"
      flush
      skeleton="kpis"
      skeletonSize={5}
      capture={{ filename: "hip3-dex-registry", claim }}
      legend={legend.length > 0 ? <Legend items={legend.map((label) => ({ label }))} /> : undefined}
      {...state}
    >
      <Ribbon count={5}>
        <RibbonCell
          label="DEXs"
          value={formatCount(totalDexes)}
          split={[{ value: ribbon.dexes.active, tone: "hip3" }, { value: ribbon.dexes.halted, tone: "muted" }]}
          lines={[
            { label: "Active", value: formatCount(ribbon.dexes.active), share: share(ribbon.dexes.active, totalDexes) },
            { label: "Halted", value: formatCount(ribbon.dexes.halted), share: share(ribbon.dexes.halted, totalDexes) },
          ]}
        />
        <RibbonCell
          label="Deployers"
          value={ribbon.deployersDistinct === null ? <NoData reason="The deployers of the DEXs are not read" /> : formatCount(ribbon.deployersDistinct)}
          split={split ? [{ value: split.one, tone: "hip3" }, { value: split.several, tone: "muted" }] : undefined}
          lines={
            split && deployers
              ? [
                  { label: "One DEX", value: formatCount(split.one), share: share(split.one, deployers.length) },
                  { label: "Several", value: formatCount(split.several), share: share(split.several, deployers.length) },
                ]
              : undefined
          }
        />
        <RibbonCell
          label="Staked HYPE"
          value={ribbon.stakeHype === null ? <NoData reason="The stake of the deployers is not read" /> : hypeText(ribbon.stakeHype, 2)}
          split={stakes && stakes.activeHype !== null && stakes.haltedHype !== null ? [{ value: stakes.activeHype, tone: "hip3" }, { value: stakes.haltedHype, tone: "muted" }] : undefined}
          lines={
            stakes && stakes.activeHype !== null && stakes.haltedHype !== null && stakes.totalHype !== null
              ? [
                  { label: "Active", value: hypeText(stakes.activeHype), share: share(stakes.activeHype, stakes.totalHype) },
                  { label: "Halted", value: hypeText(stakes.haltedHype), share: share(stakes.haltedHype, stakes.totalHype) },
                ]
              : undefined
          }
        />
        <RibbonCell
          label="Fullest cap"
          value={first ? pctText(first.usedPct / 100) : <NoData reason="The open interest caps of the DEXs are not read" />}
          split={first ? [{ value: first.usedPct, tone: "hip3" }, { value: Math.max(0, 100 - first.usedPct), tone: "muted" }] : undefined}
          lines={first ? [{ label: first.dex, value: pctText(first.usedPct / 100) }, ...(second ? [{ label: second.dex, value: pctText(second.usedPct / 100) }] : [])] : undefined}
        />
        <RibbonCell
          label="Growth mode"
          value={ribbon.growthShare === null ? <NoData reason="The growth mode of the markets is not read" /> : pctText(ribbon.growthShare)}
          split={growthMarkets !== null && standardMarkets !== null ? [{ value: growthMarkets, tone: "hip3" }, { value: standardMarkets, tone: "muted" }] : undefined}
          lines={
            growthMarkets !== null && standardMarkets !== null && live !== null
              ? [
                  { label: "Growth", value: formatCount(growthMarkets), share: share(growthMarkets, live) },
                  { label: "Standard", value: formatCount(standardMarkets), share: share(standardMarkets, live) },
                ]
              : undefined
          }
        />
      </Ribbon>
    </Panel>
  );
}
