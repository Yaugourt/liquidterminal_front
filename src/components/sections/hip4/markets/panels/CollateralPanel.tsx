"use client";

import type { DoorTarget } from "@/components/socle/DoorLink";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { ChartFill } from "@/components/socle/PanelView";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { Bars } from "@/components/socle/charts/Bars";
import { formatReadTime, formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatCount, formatUsdAxis } from "@/lib/formatters/numberFormatting";
import type { Hip4Markets } from "@/services/hip4";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { dayWithYear } from "../../activity/labels";
import { dayText } from "../../settled/labels";
import { collateralText } from "../../shared/labels";
import { collateralDays, collateralFacts, isPartDay, type CollateralDay } from "../charts-model";
import { marketsText } from "../labels";
import type { Hip4MarketsTabRead } from "../read";

const pick = (answer: Hip4Markets) => answer.schedule;
const EXPECTED = ["hyperliquid"] as const;

const knownText = (day: CollateralDay) => `known for ${formatCount(day.known)} of ${marketsText(day.markets)}`;

function dayTip(day: CollateralDay, first: boolean) {
  return (
    <>
      <TipTitle>{`${dayWithYear(day.at)}, UTC day`}</TipTitle>
      <TipLine>
        <TipFigure label="Collateral, USDC" value={day.usdc === null ? "not read" : collateralText(day.usdc)} />
        <TipFigure label="Markets closing" value={formatCount(day.markets)} />
      </TipLine>
      {isPartDay(day) && <TipLine>{`A part of the day: ${knownText(day)}`}</TipLine>}
      {first && <TipLine>Today: only what closes after the reading</TipLine>}
    </>
  );
}

/**
 * The USDC locked in the live markets, by the UTC day they close: one bar a day, the same days as the closing schedule.
 * The foot dates the list of markets; the collateral comes from another copy, which can be older: the legend dates it.
 * The Overview shows it too, with a door on this tab.
 */
export function CollateralPanel({ read, door }: { read: Hip4MarketsTabRead; door?: DoorTarget }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED });
  const schedule = read.data?.schedule.data ?? null;
  const readAt = read.data?.schedule.readAt ?? null;
  const lockedAt = read.data?.asOf.contextsAt ?? null;
  const days = (schedule && collateralDays(schedule.days)) ?? [];
  const facts = collateralFacts(days);
  const span = `${formatCount(days.length)} days`;
  // Every day at 0 or unread draws nothing.
  const empty = schedule !== null && facts.largest === null;
  const status = empty && state.status !== "loading" && state.status !== "error" ? "empty" : state.status;
  const part = facts.known < facts.markets;

  return (
    <Panel
      id="hip4-markets-collateral"
      title="Collateral by closing day"
      suffix={days.length > 0 ? `next ${span}` : "live markets"}
      capture={{ filename: "hip4-collateral-by-closing-day", claim: facts.largest ? `HIP-4 markets closing on ${formatUtcDay(facts.largest.at)} (UTC) hold ${isPartDay(facts.largest) ? "at least " : ""}${collateralText(facts.largest.usdc ?? 0)} of USDC collateral.` : undefined }}
      figures={
        facts.total !== null && (
          <Figures>
            <Figure label={`Closing within ${span}`} value={collateralText(facts.total)} sub={part ? `known for ${formatCount(facts.known)} of ${marketsText(facts.markets)}` : "USDC"} />
            {facts.largest && <Figure label="Largest day" size="sm" value={collateralText(facts.largest.usdc ?? 0)} sub={`${dayText(facts.largest.at, readAt)}, UTC day`} />}
          </Figures>
        )
      }
      legend={
        schedule && (
          <Legend>
            <span>{`USDC locked${lockedAt !== null ? ` on ${formatReadTime(lockedAt, "stamp")}` : ""}, our own method`}</span>
            <span>Today: only what closes after the reading</span>
            {part && <span>{`Hatched: a day with markets that have no figure. Known for ${formatCount(facts.known)} of ${marketsText(facts.markets)}`}</span>}
            <span>{`Not drawn: ${marketsText(schedule.later.total)} closing later, ${formatCount(schedule.noKey.total)} with no closing time`}</span>
          </Legend>
        )
      }
      door={door}
      emptyLabel="No collateral is read on a market that closes in these days"
      skeleton="block"
      reserveHeight={260}
      {...state}
      status={status}
    >
      {days.length > 0 && (
        <ChartFill height={220}>
          {(height) => (
            <Bars
              label={`USDC locked in live markets, by the UTC day they close, next ${span}`}
              from="start"
              height={height}
              valueText={collateralText}
              bars={days.map((day) => ({ key: String(day.at), value: day.usdc, partial: isPartDay(day) }))}
              axisText={formatUsdAxis}
              slotText={(index) => formatUtcDay(days[index]?.at ?? 0)}
              tip={(index) => (days[index] ? dayTip(days[index], index === 0) : null)}
            />
          )}
        </ChartFill>
      )}
    </Panel>
  );
}
