"use client";

import { useMemo } from "react";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { Bars } from "@/components/socle/charts/Bars";
import { formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { SpotTokenPair } from "@/services/spot";
import { FillHeight } from "../../shared/FillHeight";
import { Swatch } from "../../shared/marks";
import { blockNote } from "../../shared/reasons";
import { candlePanelState, type SpotCandlesState } from "../candle-state";
import { HABIT_MIN_HOURS, habitDrawable, hourSlots, volumeByHour, type HabitFacts, type HourOfDay } from "../charts-model";
import { unitsAxis, unitsText } from "../hour-words";

const HEIGHT = 220;
const CHART_IMAGE = 190;

const hourName = (hour: number) => `${String(hour).padStart(2, "0")}:00`;

function hourTip(entry: HourOfDay, unit: string) {
  return (
    <>
      <TipTitle>{`${hourName(entry.hour)} to ${hourName((entry.hour + 1) % 24)} UTC`}</TipTitle>
      <TipLine>
        <TipFigure label="Median day" value={`${unitsText(entry.median)} ${unit}`} />
      </TipLine>
      {entry.most && (
        <TipLine>
          <TipFigure label={`Most, ${formatUtcDay(entry.most.t)}`} value={`${unitsText(entry.most.volume)} ${unit}`} />
        </TipLine>
      )}
      <TipLine>
        <TipFigure label="Traded" value={`${formatCount(entry.traded)} of ${formatCount(entry.days)} days`} />
      </TipLine>
    </>
  );
}

function figures(facts: HabitFacts, unit: string) {
  return (
    facts.busiest &&
    facts.quietest && (
      <Figures>
        <Figure label="Busiest hour, UTC" value={hourName(facts.busiest.hour)} sub={`median ${unitsText(facts.busiest.median)} ${unit}`} />
        <Figure label="Quietest hour" size="sm" value={hourName(facts.quietest.hour)} sub={`median ${unitsText(facts.quietest.median)} ${unit}`} />
      </Figures>
    )
  );
}

/** What each hour of the day usually trades: when in the day is this token traded? */
export function HourPanel({ pair, read }: { pair: SpotTokenPair; read: SpotCandlesState }) {
  const answer = read.answer;
  const block = answer?.candles ?? null;
  const rows = block?.data?.rows;
  const readAt = block?.readAt ?? null;
  const windowMs = answer?.windowMs ?? null;
  const fresh = block?.status === "ok";
  const facts = useMemo(() => (rows && windowMs !== null && readAt !== null ? volumeByHour(hourSlots(rows, windowMs, readAt, fresh)) : null), [rows, windowMs, readAt, fresh]);
  const unit = pair.base.name;
  const note = block ? blockNote(block) : null;
  const drawable = facts !== null && habitDrawable(facts);
  const days = facts ? Math.round(facts.slots / 24) : null;
  const claim =
    facts && drawable && facts.busiest
      ? `Over ${formatCount(days)} days, the hour from ${hourName(facts.busiest.hour)} UTC traded the most ${unit} on ${pair.name}: a median of ${unitsText(facts.busiest.median)}.`
      : undefined;

  return (
    <Panel
      id="spot-token-hours"
      title="Volume by hour of day"
      suffix={days !== null && drawable ? `UTC, ${formatCount(days)} days` : "UTC"}
      controlWraps
      capture={{ filename: "spot-token-volume-by-hour", claim }}
      figures={facts && drawable ? figures(facts, unit) : undefined}
      legend={
        facts &&
        drawable && (
          <Legend className="!whitespace-normal">
            <Swatch className="bg-series-1" label={`Median volume of the hour, in ${unit}`} />
            <span>From hourly candles. An hour with no trade counts as 0, the hour running is left out</span>
            {facts.largest && <span>{`Largest single hour: ${unitsText(facts.largest.volume)}, ${formatUtcDay(facts.largest.t)} ${hourName(new Date(facts.largest.t).getUTCHours())} UTC`}</span>}
            {note && <span>{note}</span>}
          </Legend>
        )
      }
      skeleton="block"
      reserveHeight={HEIGHT}
      emptyLabel="No trade in the hours read"
      onRetry={read.refetch}
      {...candlePanelState(read)}
    >
      {facts &&
        (drawable ? (
          <FillHeight min={HEIGHT} image={CHART_IMAGE}>
            {(height) => (
              <Bars
                label={`Median volume of ${pair.name} by hour of the day, in ${unit}`}
                bars={facts.hours.map((entry) => ({ key: String(entry.hour), value: entry.days > 0 ? entry.median : null }))}
                axisText={unitsAxis}
                slotText={hourName}
                tip={(index) => (facts.hours[index] ? hourTip(facts.hours[index], unit) : null)}
                minEvery={6}
                from="start"
                height={height}
              />
            )}
          </FillHeight>
        ) : (
          <div className="flex flex-1 items-center">
            <p className="text-[13px] leading-5 text-text-secondary">{`Too few hours with a trade to compare the hours of the day: ${formatCount(facts.traded)} of ${formatCount(facts.slots)}. It takes ${HABIT_MIN_HOURS / 24} days, with a trade in half of the hours.`}</p>
          </div>
        ))}
    </Panel>
  );
}
