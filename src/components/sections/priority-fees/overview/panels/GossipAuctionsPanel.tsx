"use client";

import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { Ribbon, RibbonCell } from "@/components/socle/Ribbon";
import { formatUtcClock } from "@/lib/formatters/dateFormatting";
import type { PfGossipLive, PriorityFeesOverview } from "@/services/priority-fees";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { hypeText, ipText } from "../model";
import type { PfRead } from "../read";

const EXPECTED = ["hyperliquid"] as const;
const pick = (answer: PriorityFeesOverview) => answer.gossipLive;
const isEmpty = (data: PfGossipLive) => data.slots.length === 0;

/**
 * The gossip auctions running at the read, one cell per slot: the price at the read, the price it started at (10 times
 * the previous winning price, never under the floor), when it ends, and the IP that won the slot's previous auction. A
 * slot whose previous auction had no winner says so. Read from Hyperliquid every 20 seconds.
 */
export function GossipAuctionsPanel({ read }: { read: PfRead }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const data = read.data?.gossipLive.data ?? null;
  if (!data) return null;
  const atFloor = (price: number) => price <= data.floor;

  return (
    <Panel
      id="pf-gossip-auctions"
      title="Gossip auctions"
      suffix="running at the read"
      flush
      skeleton="kpis"
      skeletonSize={3}
      capture={{ filename: "priority-gossip-auctions" }}
      legend={
        <Legend
          items={[
            { label: `Each starts at 10x the last winning price, floor ${hypeText(data.floor)} HYPE` },
            { label: "Won by the IP of a node, not a wallet" },
            { label: "IPs masked" },
          ]}
        />
      }
      emptyLabel="No gossip auction is running"
      {...state}
    >
      <Ribbon count={data.slots.length}>
        {data.slots.map((slot) => (
          <RibbonCell
            key={slot.slot}
            label={`Slot ${slot.slot}, HYPE now`}
            value={hypeText(slot.price)}
            lines={[
              { label: "Started at", value: `${hypeText(slot.startPrice)}${atFloor(slot.startPrice) ? " (floor)" : ""}` },
              { label: "Ends", value: `${formatUtcClock(slot.start + slot.durationSeconds * 1000)} UTC` },
              { label: "Previous winner", value: slot.previousWinner === null ? <NoData reason="No winner yet at the floor" /> : <span className="mono">{ipText(slot.previousWinner)}</span> },
            ]}
          />
        ))}
      </Ribbon>
    </Panel>
  );
}
