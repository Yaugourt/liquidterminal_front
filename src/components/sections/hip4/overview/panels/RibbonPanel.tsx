"use client";

import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { Ribbon, RibbonCell } from "@/components/socle/Ribbon";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { Hip4Glance, Hip4Overview } from "@/services/hip4";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { pctText } from "../../../hip3/shared/labels";
import { categoryText, collateralText, contractsText, missingContexts } from "../../shared/labels";
import { topCategory } from "../model";
import type { Hip4Read } from "../read";

const pick = (answer: Hip4Overview) => answer.glance;
const EXPECTED = ["hyperliquid"] as const;
const isEmpty = (data: Hip4Glance) => data.marketsOpen.total === 0;

/**
 * The size of HIP-4 at a glance, in one ribbon: the markets open (a question or an isolated outcome, counted once), the
 * contracts traded in 24 hours, the collateral locked, how many markets close within 7 days (with the 24 hour and 1 hour
 * windows inside it) and how many wait for their result. Contracts and collateral come from the outcome contexts: when
 * the service has none, those cells are an en dash with the reason, never 0.
 */
export function RibbonPanel({ read }: { read: Hip4Read }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const block = read.data?.glance ?? null;
  const g = block?.data ?? null;
  const category = read.data ? topCategory(read.data.byCategory) : null;
  if (!block || !g) return null;

  const why = missingContexts(block.reasons);
  const total = g.marketsOpen.total;
  const collateral = g.collateralUsdc.value;
  const claim = g.contracts24h !== null ? `${formatCount(total)} HIP-4 markets are open and ${contractsText(g.contracts24h)} contracts were traded in 24 hours.` : `${formatCount(total)} HIP-4 markets are open.`;

  return (
    <Panel
      id="hip4-glance"
      title="HIP-4 at a glance"
      suffix="open now"
      flush
      skeleton="kpis"
      skeletonSize={5}
      emptyLabel="No HIP-4 market is open"
      capture={{ filename: "hip4-at-a-glance", claim }}
      legend={
        <Legend
          items={[
            { label: "Contracts are shares of an outcome, not dollars" },
            { label: "Collateral: our own method, not Hyperliquid's" },
            { label: "Each closing window contains the one before" },
          ]}
        />
      }
      {...state}
    >
      <Ribbon count={5}>
        <RibbonCell
          label="Open markets"
          value={formatCount(total)}
          split={[{ value: g.marketsOpen.questions, tone: "hip3" }, { value: g.marketsOpen.isolated, tone: "muted" }]}
          lines={[
            { label: "Questions", value: formatCount(g.marketsOpen.questions) },
            { label: "Isolated", value: formatCount(g.marketsOpen.isolated) },
          ]}
        />
        <RibbonCell
          label="Contracts, 24h"
          value={g.contracts24h === null ? <NoData reason={why} /> : contractsText(g.contracts24h)}
          lines={[
            { label: "Top 10 markets", value: g.top10Share === null ? <NoData reason={why} /> : pctText(g.top10Share) },
            ...(category && category.shareOfContracts !== null ? [{ label: categoryText(category.category), value: pctText(category.shareOfContracts) }] : []),
          ]}
        />
        <RibbonCell
          label="Collateral, USDC"
          value={collateral === null ? <NoData reason={why} /> : collateralText(collateral)}
          lines={collateral === null || total === 0 ? [] : [{ label: "Per open market", value: <span title="The collateral divided by the number of open markets. Hyperliquid does not publish the collateral of a market: Liquid Terminal works it out from the tokens in circulation">{collateralText(collateral / total)}</span> }]}
        />
        <RibbonCell
          label="Closing within 7 days"
          value={formatCount(g.closes.d7)}
          lines={[
            { label: "Within 24 hours", value: formatCount(g.closes.h24) },
            { label: "Within 1 hour", value: formatCount(g.closes.h1) },
          ]}
        />
        <RibbonCell
          label="Awaiting settlement"
          value={formatCount(g.awaiting)}
          split={[{ value: g.awaiting, tone: "hip3" }, { value: Math.max(0, total - g.awaiting), tone: "muted" }]}
          lines={[{ label: "Of open markets", value: total > 0 ? pctText(g.awaiting / total) : "" }]}
        />
      </Ribbon>
    </Panel>
  );
}
