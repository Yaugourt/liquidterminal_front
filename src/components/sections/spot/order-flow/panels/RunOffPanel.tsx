"use client";

import { memo, useMemo } from "react";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { Bars } from "@/components/socle/charts/Bars";
import { bucketSpan } from "@/components/socle/charts/StackedBars";
import { formatUtcClock, formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatCount, formatUsdAxis } from "@/lib/formatters/numberFormatting";
import type { SpotOrderFlow } from "@/services/spot";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { FillHeight } from "../../shared/FillHeight";
import { pairText, volumeText } from "../../shared/labels";
import { Swatch } from "../../shared/marks";
import { blockNote } from "../../shared/reasons";
import { runOff, TWAP_MIN_ORDERS, type RunOffBlock, type RunOffFacts } from "../charts-model";
import { minuteStamp, SIDE_WORDS } from "../model";
import { useLiveOrders, type SpotFlowRead } from "../read";

const pickOrders = (answer: SpotOrderFlow) => answer.orders;
const EXPECTED = ["hyperliquid", "hypedexer"] as const;
const HEIGHT = 220;
const CHART_IMAGE = 190;
const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;

/** The word under a bar: the hour of a bar of one hour, the day of a longer one. */
const slotName = (t: number, stepMs: number) => (stepMs === HOUR_MS ? formatUtcClock(t) : formatUtcDay(t));
/** The least bars between two words: 6 hours, two days, one day, so the words fall at one hour of the day. */
const wordsEvery = (stepMs: number) => (stepMs === HOUR_MS ? 6 : stepMs < DAY_MS ? (2 * DAY_MS) / stepMs : 1);
const stepName = (stepMs: number) => (stepMs >= DAY_MS ? "UTC day" : stepMs === HOUR_MS ? "hour (UTC)" : `${stepMs / HOUR_MS} hours (UTC)`);
const ordersText = (count: number) => `${formatCount(count)} ${count === 1 ? "order" : "orders"}`;

function blockTip(block: RunOffBlock, stepMs: number) {
  return (
    <>
      <TipTitle>{`Ends ${stepMs >= DAY_MS ? `${formatUtcDay(block.t)}, UTC day` : bucketSpan(block.t, stepMs)}`}</TipTitle>
      <TipLine>
        <TipFigure label={`To buy, ${ordersText(block.buys)}`} value={volumeText(block.buy)} />
      </TipLine>
      <TipLine>
        <TipFigure label={`To sell, ${ordersText(block.sells)}`} value={volumeText(block.sell)} />
      </TipLine>
      {block.largest && (
        <TipLine>
          <TipFigure label={`Largest: ${SIDE_WORDS[block.largest.side]} ${pairText(block.largest.pair)}`} value={volumeText(block.largest.leftUsd ?? 0)} />
        </TipLine>
      )}
    </>
  );
}

function figures(facts: RunOffFacts) {
  return (
    <Figures>
      <Figure label="Left to buy, est." value={volumeText(facts.buy)} />
      <Figure label="Left to sell, est." size="sm" value={volumeText(facts.sell)} />
      <Figure label="Ends within 24h" size="sm" value={volumeText(facts.soonBuy + facts.soonSell)} sub={`buy ${volumeText(facts.soonBuy)}, sell ${volumeText(facts.soonSell)}`} />
    </Figures>
  );
}

/** What the running TWAP orders still have to buy and sell, by the time they end: how long will the flow last? */
export const RunOffPanel = memo(function RunOffPanel({ read }: { read: SpotFlowRead }) {
  const state = useBlockPanel(read, pickOrders, { expected: EXPECTED, isEmpty: (data) => data.rows.length === 0 });
  const { at, rows } = useLiveOrders(read);
  const facts = useMemo(() => (rows && at !== null ? runOff(rows, at) : null), [rows, at]);
  const block = read.data?.orders ?? null;
  const complete = read.data?.orders.data?.complete ?? true;
  const note = block ? blockNote(block) : null;
  const enough = facts !== null && facts.orders >= TWAP_MIN_ORDERS;
  const last = enough ? facts.blocks[facts.blocks.length - 1] : undefined;
  const claim =
    facts && last
      ? `${complete ? "Running" : "The largest running"} spot TWAP orders had ${complete ? "" : "at least "}${volumeText(facts.buy)} left to buy and ${complete ? "" : "at least "}${volumeText(facts.sell)} left to sell, the last ending ${formatUtcDay(last.t)} (estimate).`
      : undefined;

  return (
    <Panel
      id="spot-flow-runoff"
      title="TWAP run-off"
      suffix="by end time, est."
      controlWraps
      capture={{ filename: "spot-twap-run-off", claim }}
      figures={facts && facts.orders > 0 ? figures(facts) : undefined}
      legend={
        facts && (
          <Legend className="!whitespace-normal">
            <Swatch className="bg-up" label="Left to buy" />
            <Swatch className="bg-down" label="Left to sell" />
            <span>{`A bar: orders that end in that ${stepName(facts.stepMs)}, with all they have left`}</span>
            <span>Estimate: each order keeps an even pace and runs to its end</span>
            {facts.largest && facts.buy + facts.sell > 0 && (
              <span>{`Largest order: ${volumeText(facts.largest.leftUsd ?? 0)} left, ends ${minuteStamp(facts.largest.endsAt)}`}</span>
            )}
            {facts.unpriced > 0 && <span>{`Left out, no price: ${ordersText(facts.unpriced)}`}</span>}
            {!complete && <span>The list is cut: each bar is a floor</span>}
            {note && <span>{note}</span>}
          </Legend>
        )
      }
      skeleton="block"
      reserveHeight={HEIGHT}
      emptyLabel="No TWAP order is running"
      {...state}
    >
      {facts &&
        (enough ? (
          <FillHeight min={HEIGHT} image={CHART_IMAGE}>
            {(height) => (
              <Bars
                label="Dollars left to buy and sell by running TWAP orders, by the time they end"
                bars={facts.blocks.map((entry, index) => ({
                  key: String(entry.t),
                  value: entry.buy + entry.sell,
                  // The block running now is only partly ahead.
                  partial: index === 0,
                  parts: [
                    { value: entry.buy, className: "fill-up" },
                    { value: entry.sell, className: "fill-down" },
                  ],
                }))}
                axisText={formatUsdAxis}
                slotText={(index) => slotName(facts.blocks[index]?.t ?? 0, facts.stepMs)}
                tip={(index) => (facts.blocks[index] ? blockTip(facts.blocks[index], facts.stepMs) : null)}
                minEvery={wordsEvery(facts.stepMs)}
                from="start"
                height={height}
              />
            )}
          </FillHeight>
        ) : (
          <p className="text-[13px] leading-5 text-text-secondary">{`Too few priced orders to draw their ends: ${formatCount(facts.orders)}.`}</p>
        ))}
    </Panel>
  );
});
