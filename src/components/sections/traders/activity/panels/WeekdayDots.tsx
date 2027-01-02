"use client";

import { useMemo } from "react";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { useIsPhone } from "@/components/socle/PhoneFold";
import { formatUtcDay } from "@/lib/formatters/dateFormatting";
import { DotRows, type DotLane } from "@/components/socle/charts/DotRows";
import { compactCountText, countText } from "../../shared/labels";
import { WEEKDAYS, weekdayHabits, type DayCount } from "../model";

/** Days drawn in the accent colour: the last seven, one per weekday when none is missing. */
const RECENT = 7;

/** One dot per UTC day, a lane per weekday, a tick at the weekday's median: is a weekday busy by habit, or once? */
export function WeekdayDots({ days, laneHeight }: { days: readonly DayCount[]; laneHeight?: number }) {
  const phone = useIsPhone();
  const { lanes, domain, byId } = useMemo(() => {
    const recent = new Set(days.slice(-RECENT).map((day) => day.day));
    const habits = weekdayHabits(days);
    const values = days.map((day) => day.value);
    const [low, high] = [Math.min(...values), Math.max(...values)];
    const pad = (high - low || high || 1) * 0.04;
    return {
      byId: new Map(days.map((day) => [String(day.day), { day, habit: habits.find((habit) => habit.weekday === day.weekday) }])),
      domain: [low - pad, high + pad] as const,
      lanes: habits.map((habit): DotLane => ({
        id: String(habit.weekday),
        label: phone ? WEEKDAYS[habit.weekday].slice(0, 3) : WEEKDAYS[habit.weekday],
        sub: `${habit.days.length} ${habit.days.length === 1 ? "day" : "days"}`,
        points: habit.days.map((day) => ({ id: String(day.day), value: day.value, tone: recent.has(day.day) ? "accent" : "quiet" })),
        mark: habit.median,
        value: countText(Math.round(habit.median)),
      })),
    };
  }, [days, phone]);

  return (
    <DotRows
      lanes={lanes}
      domain={domain}
      formatTick={compactCountText}
      laneHeight={laneHeight}
      labelWidth={phone ? 76 : 124}
      valueWidth={48}
      valueHead="Median"
      label="Addresses that traded in each UTC day, by weekday"
      describe={(lane, point) => `${WEEKDAYS[Number(lane.id)]} ${formatUtcDay(Number(point.id))}: ${countText(point.value)} addresses, median ${lane.value}`}
      tip={(lane, point) => {
        const habit = byId.get(point.id)?.habit;
        return (
          <>
            <TipTitle>{`${WEEKDAYS[Number(lane.id)]} ${formatUtcDay(Number(point.id))}`}</TipTitle>
            <TipLine>
              <TipFigure label="Traded that day" value={countText(point.value)} />
            </TipLine>
            {habit && (
              <TipLine>
                <TipFigure label={`Median of ${habit.days.length}`} value={countText(Math.round(habit.median))} />
              </TipLine>
            )}
          </>
        );
      }}
    />
  );
}
