"use client";

import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { Ribbon, RibbonCell } from "@/components/socle/Ribbon";
import type { TradersGlance, TradersOverview } from "@/services/traders";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { changePercentText, clockText, countText, pctText, reasonText, usdText } from "../../shared/labels";
import { neverTradedOf, neverTradedText } from "../../shared/sizes";
import type { TradersRead } from "../read";

const pick = (answer: TradersOverview) => answer.glance;
const EXPECTED = ["hypedexer", "hyperliquid"] as const;
const isEmpty = (data: TradersGlance) => Object.values(data).every((value) => value === null);

/**
 * Traders at a glance: three ways of counting people, each named for what it counts. "Traded" cells are addresses with
 * a fill in the window (the data source's 24 h count and rankings); "listed" cells are rows of Hyperliquid's ranking
 * file, a floor and never the number of traders. A cell whose input was not read is an en dash with the reason.
 */
export function GlancePanel({ read }: { read: TradersRead }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const block = read.data?.glance ?? null;
  const g = block?.data ?? null;
  if (!block || !g) return <Panel id="traders-glance" title="Traders at a glance" flush skeleton="kpis" skeletonSize={6} {...state} />;
  const size = read.data?.accountSize.data ?? null;
  const never = size ? neverTradedOf(size.classes) : null;
  const missing = <NoData reason={reasonText(block.reasons)} />;
  const listedMissing = <NoData reason="Hyperliquid's ranking file could not be read" />;
  const claim = g.traded24h ? `${countText(g.traded24h.count)} addresses traded on Hyperliquid in the last 24 hours.` : undefined;

  return (
    <Panel
      id="traders-glance"
      title="Traders at a glance"
      flush
      skeleton="kpis"
      skeletonSize={6}
      emptyLabel="No count of traders was read"
      capture={{ filename: "traders-at-a-glance", claim }}
      legend={
        <Legend
          items={[
            { label: "Traded: addresses with a fill in the rolling window" },
            { label: "Listed: rows of Hyperliquid's ranking file, a floor" },
            { label: "All time: since the data source starts" },
            { label: "An address is not a person" },
            ...(size && never ? [{ label: `The mean is of all the listed accounts: ${neverTradedText(never, size.valueListed)}` }] : []),
          ]}
        />
      }
      door={{ label: "Activity", href: "/traders/activity" }}
      {...state}
    >
      <Ribbon count={6}>
        <RibbonCell
          label="Traded, 24h"
          value={g.traded24h ? countText(g.traded24h.count) : missing}
          lines={
            g.traded24h
              ? [
                  ...(g.traded24h.changePct !== null ? [{ label: "Change", value: <span title="The change the data source gives with the count; it does not publish its base">{changePercentText(g.traded24h.changePct)}</span> }] : []),
                  { label: "Read", value: clockText(g.traded24h.readAt) },
                ]
              : []
          }
        />
        <RibbonCell label="Traded, 7d" value={g.traded7d ? countText(g.traded7d.count) : missing} lines={g.traded7d?.rankedAt ? [{ label: "As of", value: clockText(g.traded7d.rankedAt) }] : []} />
        <RibbonCell label="Traded, 30d" value={g.traded30d ? countText(g.traded30d.count) : missing} lines={g.traded30d?.rankedAt ? [{ label: "As of", value: clockText(g.traded30d.rankedAt) }] : []} />
        <RibbonCell
          label="Traded, all time"
          value={g.tradedAll ? countText(g.tradedAll.count) : missing}
          lines={g.tradedAll?.rankedAt ? [{ label: "As of", value: clockText(g.tradedAll.rankedAt) }] : []}
        />
        <RibbonCell
          label="Listed accounts"
          value={g.listed ? countText(g.listed.accounts) : listedMissing}
          lines={
            g.listed
              ? [
                  { label: "Traded 7d", value: countText(g.listed.tradedWeek) },
                  { label: "Share", value: pctText(g.listed.accounts > 0 ? g.listed.tradedWeek / g.listed.accounts : null) },
                  { label: "Read", value: clockText(g.listed.readAt) },
                ]
              : []
          }
        />
        <RibbonCell
          label="Median listed account"
          value={g.listedValue ? usdText(g.listedValue.median) : listedMissing}
          lines={
            g.listedValue
              ? [
                  { label: "Mean", value: usdText(g.listedValue.mean) },
                  { label: "At $0", value: countText(g.listedValue.atZero) },
                ]
              : []
          }
        />
      </Ribbon>
    </Panel>
  );
}
