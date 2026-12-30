"use client";

import { useMemo } from "react";
import { DayBars, type DaySlot } from "@/components/socle/charts/DayBars";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { ChartFill } from "@/components/socle/PanelView";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatUtcClock, formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatCount, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { PerpsOrderFlow, PnlBlockData } from "@/services/perps";
import { directionTone } from "../../shared/cells";
import { pnlFigures, pnlIsOff } from "../model";
import { useOrderFlowPanel, type OrderFlowRead } from "../useOrderFlowPanel";

const pick = (answer: PerpsOrderFlow) => answer.pnl;
const isEmpty = (data: PnlBlockData) => data.days.length === 0;

const toneOf = (value: number) => directionTone(value) ?? "neutral";

/**
 * The realized result of every perpetual market together, by UTC day over the last ten days: a gain is drawn up in the
 * up colour, a loss down in the down colour (a result, never a side). The day in progress is drawn lighter and left
 * out of the last, worst and best days. The back reads this result only when it is switched on: while it is off the
 * block is unavailable for one known reason, and the panel is an empty panel that says so, with no Retry.
 */
export function PnlPanel({ read }: { read: OrderFlowRead }) {
  const live = useOrderFlowPanel(read, pick, { isEmpty });
  const off = read.data !== null && read.data.pnl.status === "unavailable" && pnlIsOff(read.data.pnl.reasons);
  const state = off ? { ...live, status: "empty" as const } : live;
  const block = read.data?.pnl.data ?? null;
  const facts = useMemo(() => (block ? pnlFigures(block) : null), [block]);
  const slots = useMemo<DaySlot[]>(() => (facts ? facts.days.map((day) => ({ day: day.date, value: day.pnlUsd, partial: day.partial })) : []), [facts]);
  const readAt = read.data?.pnl.readAt ?? null;
  const worst = facts?.worst ?? null;

  return (
    <Panel
      id="perps-of-pnl"
      title="Realized result"
      suffix="by day, 10 days"
      emptyLabel={off ? "Daily result off" : "No result read"}
      capture={{ filename: "order-flow-realized-result", claim: facts && worst ? `Traders realized ${formatUsdFigure(facts.totalUsd, { signed: true })} over ten days; ${formatUtcDay(worst.date)} alone was ${formatUsdFigure(worst.pnlUsd, { signed: true })}.` : undefined }}
      figures={
        facts && (
          <Figures>
            <Figure label="Last full day" value={formatUsdFigure(facts.lastFullDay?.pnlUsd ?? null, { signed: true })} sub={facts.lastFullDay ? formatUtcDay(facts.lastFullDay.date) : undefined} tone={facts.lastFullDay ? toneOf(facts.lastFullDay.pnlUsd) : "neutral"} />
            <Figure size="sm" label="Worst day" value={formatUsdFigure(facts.worst?.pnlUsd ?? null, { signed: true })} sub={facts.worst ? formatUtcDay(facts.worst.date) : undefined} tone={facts.worst ? toneOf(facts.worst.pnlUsd) : "neutral"} />
            <Figure size="sm" label="Best day" value={formatUsdFigure(facts.best?.pnlUsd ?? null, { signed: true })} sub={facts.best ? formatUtcDay(facts.best.date) : undefined} tone={facts.best ? toneOf(facts.best.pnlUsd) : "neutral"} />
            <Figure size="sm" label="10 days" value={formatUsdFigure(facts.totalUsd, { signed: true })} sub={facts.partialDay ? "today included" : undefined} tone={toneOf(facts.totalUsd)} />
          </Figures>
        )
      }
      legend={
        facts && (
          <>
            <Legend items={[{ label: "Net gain", tone: "up" }, { label: "Net loss", tone: "down" }]} />
            {facts.partialDay && readAt !== null && <Legend items={[{ label: `Lighter bar: today, until ${formatUtcClock(readAt)} UTC` }]} />}
            <Legend items={[{ label: `Closed trades only, before fees, ${formatCount(facts.markets)} perpetual markets` }]} />
          </>
        )
      }
      skeleton="block"
      reserveHeight={200}
      {...state}
    >
      {facts && (
        <ChartFill height={210}>
          {(height) => (
            <DayBars
              slots={slots}
              signed
              height={height}
              label="Realized result by UTC day over the last ten days"
              tip={(slot) => {
                const day = facts.days.find((candidate) => candidate.date === slot.day);
                return (
                  <>
                    <TipTitle>{formatUtcDay(slot.day)}{day?.partial ? ", in progress" : ""}</TipTitle>
                    <TipLine>
                      <TipFigure label="Result" value={formatUsdFigure(slot.value, { signed: true })} tone={slot.value === null ? undefined : slot.value > 0 ? "up" : slot.value < 0 ? "down" : undefined} />
                      {day && <TipFigure label="Markets" value={formatCount(day.markets)} />}
                    </TipLine>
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
