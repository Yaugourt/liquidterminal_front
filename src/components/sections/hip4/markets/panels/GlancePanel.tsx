"use client";

import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { Ribbon, RibbonCell } from "@/components/socle/Ribbon";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { Hip4Markets, Hip4MarketsGlance } from "@/services/hip4";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { pctText } from "../../../hip3/shared/labels";
import { Dash } from "../../shared/cells";
import { hip4Door } from "../../shared/doors";
import { collateralText, contractsText } from "../../shared/labels";
import { spanText } from "../../settled/labels";
import { marketsText, WHY } from "../labels";
import { fraction } from "../model";
import type { Hip4MarketsTabRead } from "../read";

const pick = (answer: Hip4Markets) => answer.glance;
const EXPECTED = ["hyperliquid"] as const;

const shareText = (part: number | null, whole: number | null) => {
  const value = fraction(part, whole);
  return value === null ? <Dash why={WHY.contracts} end={false} /> : pctText(value);
};

/** What the image of the ribbon says under its title. */
const claimOf = (g: Hip4MarketsGlance) => `${marketsText(g.live.total)} live on HIP-4, ${formatCount(g.closes.h24)} of them closing within 24 hours.`;

const contracts = (value: number | null) => (value === null ? <Dash why={WHY.contracts} end={false} /> : contractsText(value));
const collateral = (value: number | null) => (value === null ? <Dash why={WHY.collateral} end={false} /> : collateralText(value));

/**
 * The open markets in four figures: how many are live and how many await their result, the collateral locked, the
 * contracts of 24 hours and how soon the live markets close. The longest wait for a result is said in the legend.
 */
export function GlancePanel({ read }: { read: Hip4MarketsTabRead }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED });
  const g = read.data?.glance.data ?? null;
  const longest = read.data?.awaiting.data?.rows[0]?.delayMs ?? null;
  const legend = [
    { label: "Contracts are not dollars" },
    { label: "Collateral: our own method, not Hyperliquid's" },
    { label: "A market is a question or an isolated outcome" },
    ...(longest !== null && g && g.awaiting > 0 ? [{ label: `Longest wait for a result: ${spanText(longest)}` }] : []),
  ];

  return (
    <Panel
      id="hip4-markets-glance"
      title="Markets at a glance"
      suffix="open markets"
      flush
      skeleton="kpis"
      skeletonSize={4}
      capture={{ filename: "hip4-markets-at-a-glance", claim: g ? claimOf(g) : undefined }}
      legend={<Legend items={legend} className="max-[760px]:whitespace-normal" />}
      door={hip4Door("Overview")}
      {...state}
    >
      {/* The rules between the cells stop short of the notes under them. */}
      {g && (
        <div className="pb-3">
          <Ribbon count={4}>
            <RibbonCell
              label="Live markets"
              value={formatCount(g.live.total)}
              split={[
                { value: g.live.questions, tone: "hip3" },
                { value: g.live.isolated, tone: "muted" },
              ]}
              lines={[
                { label: "Questions", value: formatCount(g.live.questions) },
                { label: "Isolated", value: formatCount(g.live.isolated) },
                { label: "Awaiting settlement", value: formatCount(g.awaiting) },
              ]}
            />
            <RibbonCell
              label="Live collateral, USDC"
              value={collateral(g.collateralUsdc.live)}
              // Not read: the head says so once, and no line repeats it.
              lines={
                g.collateralUsdc.live === null
                  ? undefined
                  : [
                      { label: "Awaiting", value: collateral(g.collateralUsdc.awaiting) },
                      { label: "Largest market", value: collateral(g.collateralUsdc.largest) },
                    ]
              }
            />
            <RibbonCell
              label="Contracts, 24h"
              value={contracts(g.contracts24h.total)}
              split={
                g.contracts24h.total !== null && g.contracts24h.sports !== null
                  ? [
                      { value: g.contracts24h.sports, tone: "hip3" },
                      { value: g.contracts24h.total - g.contracts24h.sports, tone: "muted" },
                    ]
                  : undefined
              }
              lines={
                g.contracts24h.total === null
                  ? undefined
                  : [
                      { label: "Sports", value: contracts(g.contracts24h.sports) },
                      // A line of its own: a third column does not fit a phone's cell.
                      { label: "Sports share", value: shareText(g.contracts24h.sports, g.contracts24h.total) },
                      { label: "Markets traded", value: g.contracts24h.marketsTraded === null ? <Dash why={WHY.contracts} end={false} /> : formatCount(g.contracts24h.marketsTraded) },
                    ]
              }
            />
            <RibbonCell
              label="Closing within 24h"
              value={formatCount(g.closes.h24)}
              lines={[
                { label: "Within 1 hour", value: formatCount(g.closes.h1) },
                { label: "No closing time", value: formatCount(g.closes.noKey) },
              ]}
            />
          </Ribbon>
        </div>
      )}
    </Panel>
  );
}
