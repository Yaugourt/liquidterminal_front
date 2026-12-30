"use client";

import { useMemo } from "react";
import { Figure, Figures } from "@/components/socle/Figure";
import { Panel } from "@/components/socle/Panel";
import { ChartFill } from "@/components/socle/PanelView";
import type { PfGossipCycles, PriorityFeesOverview } from "@/services/priority-fees";
import { Key } from "../../../hype/shared/ink";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { countText, gossipPrices, hypeText, unpricedWords } from "../model";
import type { PfRead } from "../read";
import { spanWords } from "./GlancePanel";
import { GossipCostsChart, slotInk } from "./GossipCostsChart";

const EXPECTED = ["hypedexer"] as const;
const pick = (answer: PriorityFeesOverview) => answer.gossipCycles;
const isEmpty = (data: PfGossipCycles) => gossipPrices(data.costs) === null;

/**
 * What does each gossip auction cost? A price is the one the source stored, or a tenth of the start of the next auction of
 * the slot, which is the rule of Hyperliquid. An auction with neither has no dot and is counted in the legend.
 */
export function GossipCostsPanel({ read, height }: { read: PfRead; height: number }) {
  const phone = useIsPhone();
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const cycles = read.data?.gossipCycles.data ?? null;
  const live = read.data?.gossipLive.data ?? null;
  const view = useMemo(() => gossipPrices(cycles?.costs), [cycles]);
  const absent = view && live ? live.slots.map((slot) => slot.slot).filter((slot) => !view.read.includes(slot)) : [];
  return (
    <Panel
      id="pf-gossip-costs"
      title="Gossip auction prices"
      suffix={view && !phone ? `auctions started ${spanWords(view.from, view.to)}` : undefined}
      capture={{ filename: "priority-gossip-prices" }}
      figures={
        view && (
          <Figures>
            {view.slots.map((slot, i) => (
              <Figure key={slot.slot} size={i === 0 ? "lg" : "sm"} label={`Slot ${slot.slot}, median HYPE`} value={hypeText(slot.median)} sub={`${hypeText(slot.lowest)} to ${hypeText(slot.highest)}`} />
            ))}
            <Figure size="sm" label="Auctions with a price" value={`${countText(view.rows.length)} of ${countText(view.auctions)}`} sub={`${countText(view.stored)} stored by the source`} />
          </Figures>
        )
      }
      legend={
        view && (
          <>
            {view.slots.map((slot) => <Key key={slot.slot} ink={slotInk(slot.slot)}>{`Slot ${slot.slot}`}</Key>)}
            {phone && <Key>{`Auctions started ${spanWords(view.from, view.to)}`}</Key>}
            {view.recovered > 0 && <Key>{`${countText(view.recovered)} prices read from the next auction, which starts at 10x the winning price`}</Key>}
            {unpricedWords(view).map((words) => <Key key={words}>{words}</Key>)}
            {absent.length > 0 && <Key>{`${absent.length === 1 ? "Slot" : "Slots"} ${absent.join(", ")}: not in the stored readings`}</Key>}
          </>
        )
      }
      emptyLabel="No auction of the window has a known price yet"
      skeletonSize={6}
      reserveHeight={height}
      {...state}
    >
      {view && <ChartFill height={height}>{(tall) => <GossipCostsChart view={view} height={tall} />}</ChartFill>}
    </Panel>
  );
}
