"use client";

import { memo } from "react";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { Ribbon, RibbonCell } from "@/components/socle/Ribbon";
import { formatReadTime } from "@/lib/formatters/dateFormatting";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { Block, SpotOrderFlow } from "@/services/spot";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { volumeText } from "../../shared/labels";
import { blockNote } from "../../shared/reasons";
import { ofVolumeText, type FlowTotals } from "../model";
import { useLiveOrders, type SpotFlowRead } from "../read";

const pick = (answer: SpotOrderFlow): Block<unknown> => answer.summary;
const EXPECTED = ["hyperliquid", "hypedexer"] as const;

const NO_RATIO = {
  no_order: "No order is running",
  no_volume: "No volume to set the orders against",
  unread: "The volumes of the pairs are not read",
} as const;

/** The claim of the Capture image and the summary of the panel: what is left, the two sides apart. */
export const nowClaim = (totals: FlowTotals) =>
  totals.orders === 0
    ? "No spot TWAP order was running."
    : `${formatCount(totals.orders)} spot TWAP ${totals.orders === 1 ? "order was" : "orders were"} running: an estimated ${volumeText(totals.left.buy)} left to buy and ${volumeText(totals.left.sell)} left to sell.`;

function cells(t: FlowTotals) {
  const { ofVolume } = t;
  return [
    <RibbonCell
      key="running"
      label="TWAPs running"
      value={formatCount(t.orders)}
      split={[
        { value: t.buys, tone: "native" },
        { value: t.sells, tone: "muted" },
      ]}
      lines={[
        { label: "Buying", value: formatCount(t.buys) },
        { label: "Selling", value: formatCount(t.sells) },
      ]}
    />,
    <RibbonCell
      key="left"
      label="Left to execute, est."
      value={volumeText(t.left.total)}
      split={[
        { value: t.left.buy, tone: "native" },
        { value: t.left.sell, tone: "muted" },
      ]}
      lines={[
        { label: "To buy", value: volumeText(t.left.buy) },
        { label: "To sell", value: volumeText(t.left.sell) },
      ]}
    />,
    <RibbonCell
      key="ordered"
      label="Ordered"
      value={volumeText(t.ordered.total)}
      lines={[
        { label: "Wallets", value: formatCount(t.wallets) },
        { label: "Pairs", value: formatCount(t.pairs) },
      ]}
    />,
    <RibbonCell
      key="volume"
      label="Ordered, of 24h volume"
      value={ofVolume.ratio === null ? <NoData reason={NO_RATIO[ofVolume.reason ?? "no_volume"]} /> : ofVolumeText(ofVolume.ratio)}
      lines={
        ofVolume.ratio === null
          ? []
          : [{ label: "Their 24h volume", value: volumeText(ofVolume.volume24h) }, ...(ofVolume.pairsLeftOut > 0 ? [{ label: "Pairs left out", value: formatCount(ofVolume.pairsLeftOut) }] : [])]
      }
    />,
  ];
}

/** The running spot TWAP orders in one ribbon: how many, what is left of each side, what was ordered, and against the volume. */
export const NowPanel = memo(function NowPanel({ read }: { read: SpotFlowRead }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED });
  const { at, totals } = useLiveOrders(read);
  const note = read.data ? blockNote(read.data.summary) : null;
  const legend = totals
    ? [
        { label: "Spot pairs only: perpetual orders are on Perpetuals" },
        ...(totals.oldestStart !== null ? [{ label: `Oldest running order started ${formatReadTime(totals.oldestStart, "stamp")}` }] : []),
        ...(totals.unpriced > 0 ? [{ label: `${formatCount(totals.unpriced)} ${totals.unpriced === 1 ? "order with no price is" : "orders with no price are"} in no dollar figure` }] : []),
        ...(note ? [{ label: note }] : []),
      ]
    : [];

  return (
    <Panel
      id="spot-flow-now"
      title="TWAP orders running"
      flush
      skeleton="kpis"
      skeletonSize={4}
      capture={{ filename: "spot-order-flow", claim: totals ? nowClaim(totals) : undefined }}
      legend={legend.length > 0 ? <Legend items={legend} className="!whitespace-normal" /> : undefined}
      door={{ label: "Perpetuals order flow", href: "/perpetuals/order-flow" }}
      {...state}
    >
      {totals && (
        <div className="pb-3" data-estimate-at={at ?? undefined}>
          <Ribbon count={4}>{cells(totals)}</Ribbon>
        </div>
      )}
    </Panel>
  );
});
