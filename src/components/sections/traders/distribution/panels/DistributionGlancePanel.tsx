"use client";

import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { Ribbon, RibbonCell } from "@/components/socle/Ribbon";
import type { DistributionGlance, TradersDistribution } from "@/services/traders";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { countText, pctText, usdText } from "../../shared/labels";
import type { DistributionRead } from "../read";

const pick = (answer: TradersDistribution) => answer.glance;
const EXPECTED = ["hyperliquid"] as const;
const isEmpty = (data: DistributionGlance) => data.listed === 0;

/** The five figures of the page: listed accounts, their value, the median and the mean, those at $0, and the weight of $1M or more. */
export function DistributionGlancePanel({ read }: { read: DistributionRead }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const g = read.data?.glance.data ?? null;
  if (!g) return <Panel id="traders-distribution-glance" title="Distribution at a glance" flush skeleton="kpis" skeletonSize={5} {...state} />;
  const ratio = g.median > 0 ? g.mean / g.median : null;

  return (
    <Panel
      id="traders-distribution-glance"
      title="Distribution at a glance"
      flush
      skeleton="kpis"
      skeletonSize={5}
      emptyLabel="No account is listed"
      capture={{ filename: "traders-distribution-glance", claim: g.neverTraded?.valueShare != null ? `${countText(g.neverTraded.accounts)} accounts that never traded hold ${pctText(g.neverTraded.valueShare)} of the value listed in Hyperliquid's ranking file.` : g.millionPlus.valueShare !== null ? `${pctText(g.millionPlus.valueShare)} of the value listed on Hyperliquid's ranking file sits in accounts of $1M or more.` : undefined }}
      legend={<Legend items={[{ label: "Listed: rows of Hyperliquid's ranking file" }, { label: "Accounts, not traders" }, { label: "Value now" }, ...(g.neverTraded ? [{ label: "Never traded: no volume in any window of the file, all time included" }] : [])]} />}
      door={{ label: "Leaderboard", href: "/traders/leaderboard" }}
      {...state}
    >
      <Ribbon count={5}>
        <RibbonCell label="Accounts listed" value={countText(g.listed)} lines={[]} />
        <RibbonCell
          label="Value listed"
          value={usdText(g.valueListed)}
          lines={
            g.neverTraded
              ? [
                  { label: "Never traded", value: countText(g.neverTraded.accounts) },
                  { label: "They hold", value: pctText(g.neverTraded.valueShare) },
                ]
              : []
          }
        />
        <RibbonCell
          label="Median listed account"
          value={usdText(g.median)}
          lines={[{ label: "Mean", value: usdText(g.mean) }, ...(ratio !== null ? [{ label: "Ratio", value: `${countText(Math.round(ratio))}x` }] : [])]}
        />
        <RibbonCell label="Listed accounts at $0" value={countText(g.atZero)} lines={[{ label: "Of listed", value: pctText(g.listed > 0 ? g.atZero / g.listed : null) }]} />
        <RibbonCell
          label="Value in accounts of $1M+"
          value={pctText(g.millionPlus.valueShare)}
          lines={[
            { label: "Accounts", value: countText(g.millionPlus.accounts) },
            { label: "Of listed", value: pctText(g.millionPlus.accountShare) },
          ]}
        />
      </Ribbon>
    </Panel>
  );
}
