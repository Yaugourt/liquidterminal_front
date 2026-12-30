"use client";

import { useMemo } from "react";
import { Bars } from "@/components/socle/charts/Bars";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { ChartFill } from "@/components/socle/PanelView";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatUtcClock, formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatCount, formatShare, formatUsdAxis, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { PerpsOrderFlow } from "@/services/perps";
import { marketText } from "../../shared/labels";
import { MIN_ENDING_ORDERS, twapEnds, type EndSlot } from "../charts-model";
import { runningFigures, SIDE_WORDS } from "../model";
import { useOrderFlowPanel, type OrderFlowRead } from "../useOrderFlowPanel";

const pick = (answer: PerpsOrderFlow) => answer.running;
const DAY_MS = 86_400_000;

/**
 * "TWAP money still to come": what is left to buy and to sell on the largest running perpetual TWAP orders, placed on
 * the hour or the day each order ends. The money is spent little by little until then. The back lists the largest
 * orders only, so the panel says what part of everything left they hold.
 */
export function TwapEndsPanel({ read }: { read: OrderFlowRead }) {
  const state = useOrderFlowPanel(read, pick);
  const block = read.data?.running.data ?? null;
  const nowMs = read.data?.updatedAt ?? 0;
  const ends = useMemo(() => (block ? twapEnds(block, nowMs) : null), [block, nowMs]);
  const estimated = block ? runningFigures(block).estimated : false;
  const daily = ends !== null && ends.slotMs === DAY_MS;
  // A block read in part or late is not "ok", so too few orders is said here, whatever the block's own state.
  const tooFew = block !== null && (ends?.orders ?? 0) < MIN_ENDING_ORDERS;
  const slotName = (slot: EndSlot) => (daily ? formatUtcDay(slot.t) : `${formatUtcDay(slot.t)}, ${formatUtcClock(slot.t)} to ${formatUtcClock(slot.t + (ends?.slotMs ?? 0))} UTC`);

  return (
    <Panel
      id="perps-of-ends"
      title="TWAP money still to come"
      suffix={daily ? "by day of the order's end" : "by hour of the order's end"}
      emptyLabel={`Fewer than ${MIN_ENDING_ORDERS} orders to place`}
      capture={{
        filename: "order-flow-twap-ends",
        claim: ends ? `${formatUsdFigure(ends.buyUsd)} is left to buy and ${formatUsdFigure(ends.sellUsd)} to sell on the ${formatCount(ends.orders)} largest running perpetual TWAP orders${estimated ? " (estimates)" : ""}.` : undefined,
      }}
      figures={
        ends && !tooFew && (
          <Figures>
            <Figure label={estimated ? "Left on these orders, est." : "Left on these orders"} value={formatUsdFigure(ends.listedUsd)} sub={`${formatShare(ends.share, 1, { decimals: 0 })} of ${formatUsdFigure(ends.totalUsd)} left in all`} />
            <Figure size="sm" label="To buy" value={formatUsdFigure(ends.buyUsd)} />
            <Figure size="sm" label="To sell" value={formatUsdFigure(ends.sellUsd)} />
            <Figure size="sm" label="Ending within 24h" value={formatUsdFigure(ends.soonUsd)} sub={`${formatCount(ends.soonOrders)} orders`} />
          </Figures>
        )
      }
      legend={
        ends && (
          <>
            <Legend items={[{ label: "To buy", tone: "up" }, { label: "To sell", tone: "down" }]} />
            <Legend items={[{ label: `$ left on orders that end in that ${daily ? "UTC day" : "hour, UTC"}, spent until then` }]} />
            <Legend items={[{ label: `Largest ${formatCount(ends.orders)} perpetual orders only${block && !block.complete ? ", older orders not read" : ""}` }]} />
            <Legend items={[{ label: `Hatched: the ${daily ? "day" : "hour"} already running` }]} />
          </>
        )
      }
      skeleton="block"
      reserveHeight={220}
      {...state}
      status={tooFew ? "empty" : state.status}
    >
      {ends && !tooFew && (
        <ChartFill height={220}>
          {(height) => (
            <Bars
              label={`Dollars left on the largest running TWAP orders, by the ${daily ? "UTC day" : "hour"} they end, buys above sells`}
              from="start"
              height={height}
              bars={ends.slots.map((slot, index) => ({
                key: String(slot.t),
                value: slot.buyUsd + slot.sellUsd,
                partial: index === 0,
                parts: [
                  { value: slot.sellUsd, className: "fill-down" },
                  { value: slot.buyUsd, className: "fill-up" },
                ],
              }))}
              axisText={(value) => formatUsdAxis(value)}
              slotText={(index) => {
                const t = ends.slots[index]?.t ?? 0;
                return daily || new Date(t).getUTCHours() === 0 ? formatUtcDay(t) : formatUtcClock(t);
              }}
              valueText={(value) => (value > 0 ? formatUsdFigure(value) : "")}
              tip={(index) => {
                const slot = ends.slots[index];
                if (!slot) return null;
                return (
                  <>
                    <TipTitle>{slotName(slot)}</TipTitle>
                    <TipLine>
                      <TipFigure label="To buy" value={`${formatUsdFigure(slot.buyUsd)} · ${formatCount(slot.buys)}`} tone="up" />
                      <TipFigure label="To sell" value={`${formatUsdFigure(slot.sellUsd)} · ${formatCount(slot.sells)}`} tone="down" />
                    </TipLine>
                    {slot.largest && (
                      <span className="block text-text-secondary">
                        Largest: {marketText(slot.largest.market)} {SIDE_WORDS[slot.largest.side].toLowerCase()}, {formatUsdFigure(slot.largest.leftUsd)} left
                      </span>
                    )}
                  </>
                );
              }}
            />
          )}
        </ChartFill>
      )}
    </Panel>
  );
}
