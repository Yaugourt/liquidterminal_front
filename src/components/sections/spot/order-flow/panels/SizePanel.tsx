"use client";

import { memo, useMemo } from "react";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { DotKey, DotRows, TickKey, type DotLane } from "@/components/socle/charts/DotRows";
import { formatDuration } from "@/lib/formatters/dateFormatting";
import { formatCount, formatUsdAxis } from "@/lib/formatters/numberFormatting";
import type { SpotOrderFlow } from "@/services/spot";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { FillHeight } from "../../shared/FillHeight";
import { pairText, volumeText } from "../../shared/labels";
import { blockNote } from "../../shared/reasons";
import { sizeByLength, TWAP_MIN_ORDERS, type SizeFacts } from "../charts-model";
import { minuteStamp, SIDE_WORDS } from "../model";
import { useLiveOrders, type SpotFlowRead } from "../read";

const pickOrders = (answer: SpotOrderFlow) => answer.orders;
const EXPECTED = ["hyperliquid", "hypedexer"] as const;
/** The scale of the drawing (20 px above the lanes, 24 under) and the least and most a lane takes. */
const FRAME = 44;
const LANE_MIN = 48;
const LANE_MAX = 80;

const ordersText = (count: number) => `${formatCount(count)} ${count === 1 ? "order" : "orders"}`;
/** The scale is of powers of ten: a mark says its dollars. */
const sizeTick = (power: number) => formatUsdAxis(10 ** power);

function Dots({ facts, height }: { facts: SizeFacts; height: number }) {
  const phone = useIsPhone();
  const { lanes, byId } = useMemo(
    () => ({
      byId: new Map(facts.lanes.flatMap((lane) => lane.orders.map((order) => [String(order.twapId), order] as const))),
      lanes: facts.lanes.map((lane): DotLane => ({
        id: lane.id,
        label: phone ? lane.short : lane.label,
        sub: phone ? formatCount(lane.orders.length) : ordersText(lane.orders.length),
        points: lane.orders.map((order) => ({ id: String(order.twapId), value: Math.log10(order.orderedUsd), tone: order.side === "B" ? "up" : "down", radius: 3 })),
        mark: Math.log10(lane.median),
        value: volumeText(lane.median),
      })),
    }),
    [facts, phone]
  );
  // Whole powers of ten on both sides of what is drawn.
  const low = Math.floor(Math.log10(facts.low));
  const domain = [low, Math.max(low + 1, Math.ceil(Math.log10(facts.high)))] as const;
  const describeOrder = (id: string) => {
    const order = byId.get(id);
    return order ? `${SIDE_WORDS[order.side]} ${pairText(order.pair)}, ${volumeText(order.orderedUsd)} over ${formatDuration(order.minutes * 60)}` : "";
  };
  return (
    <DotRows
      lanes={lanes}
      domain={domain}
      formatTick={sizeTick}
      labelWidth={phone ? 92 : 156}
      valueWidth={56}
      valueHead="Median"
      laneHeight={Math.min(LANE_MAX, Math.max(LANE_MIN, Math.floor((height - FRAME) / facts.lanes.length)))}
      label="The size of each running TWAP order by the length it was ordered over, on a log scale"
      describe={(lane, point) => `${describeOrder(point.id)}. Median of the orders ${lane.label}: ${lane.value}`}
      tip={(lane, point) => {
        const order = byId.get(point.id);
        if (!order) return null;
        return (
          <>
            <TipTitle>{`${SIDE_WORDS[order.side]} ${pairText(order.pair)}`}</TipTitle>
            <TipLine>
              <TipFigure label="Ordered" value={volumeText(order.orderedUsd)} />
              <TipFigure label="Over" value={formatDuration(order.minutes * 60)} />
            </TipLine>
            <TipLine>
              <TipFigure label="Ends, UTC" value={minuteStamp(order.endsAt)} />
            </TipLine>
            <TipLine>
              <TipFigure label={`Median, ${lane.label}`} value={lane.value} />
            </TipLine>
          </>
        );
      }}
    />
  );
}

/** One dot per running TWAP order, a lane per length: are the large orders the slow ones? */
export const SizePanel = memo(function SizePanel({ read }: { read: SpotFlowRead }) {
  const state = useBlockPanel(read, pickOrders, { expected: EXPECTED, isEmpty: (data) => data.rows.length === 0 });
  const { rows } = useLiveOrders(read);
  const facts = useMemo(() => (rows ? sizeByLength(rows) : null), [rows]);
  const block = read.data?.orders ?? null;
  const note = block ? blockNote(block) : null;
  const enough = facts !== null && facts.drawn >= TWAP_MIN_ORDERS;
  const shortest = enough ? facts.lanes[0] : undefined;
  const longest = enough && facts.lanes.length > 1 ? facts.lanes[facts.lanes.length - 1] : undefined;
  const claim =
    facts && shortest && longest
      ? `Among ${ordersText(facts.drawn)} running on spot TWAP, the median of those ${longest.label.toLowerCase()} was ${volumeText(longest.median)}, of those ${shortest.label.toLowerCase()} ${volumeText(shortest.median)}.`
      : undefined;
  const height = FRAME + Math.max(1, facts?.lanes.length ?? 4) * LANE_MIN;

  return (
    <Panel
      id="spot-flow-sizes"
      title="Order size by length"
      suffix="running orders"
      controlWraps
      capture={{ filename: "spot-twap-size-by-length", claim }}
      figures={
        shortest &&
        longest && (
          <Figures>
            <Figure label={`Median, ${longest.label.toLowerCase()}`} value={volumeText(longest.median)} sub={ordersText(longest.orders.length)} />
            <Figure label={`Median, ${shortest.label.toLowerCase()}`} size="sm" value={volumeText(shortest.median)} sub={ordersText(shortest.orders.length)} />
          </Figures>
        )
      }
      legend={
        facts && (
          <Legend className="!whitespace-normal">
            <DotKey tone="up">Buy order</DotKey>
            <DotKey tone="down">Sell order</DotKey>
            <TickKey>Median of the length</TickKey>
            <span>Dollars ordered at the price of the read, on a log scale</span>
            <span>Running orders only: short ones end soon, so few are seen</span>
            {facts.unpriced > 0 && <span>{`Left out, no price: ${ordersText(facts.unpriced)}`}</span>}
            {note && <span>{note}</span>}
          </Legend>
        )
      }
      skeleton="block"
      reserveHeight={height}
      emptyLabel="No TWAP order is running"
      {...state}
    >
      {facts &&
        (enough ? (
          <FillHeight min={height} image={height}>
            {(room) => <Dots facts={facts} height={room} />}
          </FillHeight>
        ) : (
          <p className="text-[13px] leading-5 text-text-secondary">{`Too few priced orders to compare: ${formatCount(facts.drawn)}.`}</p>
        ))}
    </Panel>
  );
});
