"use client";

import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { Ribbon, RibbonCell } from "@/components/socle/Ribbon";
import type { ActivityGlance, TradersActivity } from "@/services/traders";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { changePercentText, clockText, countText, pctText, reasonText } from "../../shared/labels";
import type { ActivityRead } from "../read";

const pick = (answer: TradersActivity) => answer.glance;
const EXPECTED = ["hypedexer"] as const;
const isEmpty = (data: ActivityGlance) => !data.traded24h && !data.traded7d && !data.traded30d && !data.tradedAll;

/**
 * Activity at a glance: the addresses that traded over four windows, each with its share of the next longer one. The
 * peak and the low of the hourly count are in the chart's head only.
 */
export function ActivityGlancePanel({ read }: { read: ActivityRead }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const block = read.data?.glance ?? null;
  const g = block?.data ?? null;
  if (!block || !g) return <Panel id="traders-activity-glance" title="Activity at a glance" flush skeleton="kpis" skeletonSize={4} {...state} />;
  const missing = <NoData reason={reasonText(block.reasons)} />;
  const share = (value: number | null, of: string) => (value === null ? [] : [{ label: `Of ${of}`, value: pctText(value) }]);
  const ranked = (at: number | null | undefined) => (at ? [{ label: "Ranked at", value: clockText(at) }] : []);

  return (
    <Panel
      id="traders-activity-glance"
      title="Activity at a glance"
      flush
      skeleton="kpis"
      skeletonSize={4}
      emptyLabel="No count of addresses was read"
      capture={{ filename: "traders-activity-glance", claim: g.traded24h ? `${countText(g.traded24h.count)} addresses traded on Hyperliquid in the last 24 hours.` : undefined }}
      legend={<Legend items={[{ label: "Traded: addresses with a fill in the window" }, { label: "Of: share of the next longer window" }, { label: "All time: since the data source starts" }, { label: "An address is not a person" }]} />}
      door={{ label: "Distribution", href: "/traders/distribution" }}
      {...state}
    >
      <Ribbon count={4}>
        <RibbonCell
          label="Traded, 24h"
          value={g.traded24h ? countText(g.traded24h.count) : missing}
          lines={
            g.traded24h
              ? [
                  ...(g.traded24h.changePct !== null ? [{ label: "Change", value: <span title="The change the data source gives with the count; it does not publish its base">{changePercentText(g.traded24h.changePct)}</span> }] : []),
                  ...share(g.shares.dayOfWeek, "7d"),
                  { label: "Read", value: clockText(g.traded24h.readAt) },
                ]
              : []
          }
        />
        <RibbonCell label="Traded, 7d" value={g.traded7d ? countText(g.traded7d.count) : missing} lines={[...share(g.shares.weekOfMonth, "30d"), ...ranked(g.traded7d?.rankedAt)]} />
        <RibbonCell label="Traded, 30d" value={g.traded30d ? countText(g.traded30d.count) : missing} lines={[...share(g.shares.monthOfAll, "all time"), ...ranked(g.traded30d?.rankedAt)]} />
        <RibbonCell label="Traded, all time" value={g.tradedAll ? countText(g.tradedAll.count) : missing} lines={ranked(g.tradedAll?.rankedAt)} />
      </Ribbon>
    </Panel>
  );
}
