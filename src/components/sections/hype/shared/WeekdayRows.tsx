"use client";

import { DotRows, type DotLane } from "@/components/socle/charts/DotRows";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { dayYearText, plural } from "./format";
import { RowFill } from "./RowFill";
import type { WeekdayLane } from "./weekdays";

const AROUND = 44;

/** The lanes of the days of the week, one dot a day, the median as a tick, the day with the highest median in the accent. The scale starts at zero and stops at `cap`. */
export function WeekdayRows({ lanes, cap, text, axisText, what, label, laneHeight = 34 }: { lanes: readonly WeekdayLane[]; cap: number; text: (value: number) => string; axisText: (value: number) => string; what: string; label: string; laneHeight?: number }) {
  const top = Math.max(...lanes.map((lane) => lane.median));
  const drawn = lanes.map((lane): DotLane => ({ id: lane.weekday, label: lane.weekday, points: lane.days.map((row) => ({ id: row.day, value: row.value, tone: lane.median === top ? "accent" : "quiet", radius: 3 })), mark: lane.median, value: text(lane.median) }));
  return (
    <RowFill height={AROUND + lanes.length * laneHeight}>
      {(height) => (
        <DotRows
          lanes={drawn}
          domain={[0, cap]}
          formatTick={axisText}
          labelWidth={78}
          valueWidth={64}
          valueHead="Median"
          laneHeight={Math.floor((height - AROUND) / lanes.length)}
          label={label}
          describe={(lane, point) => `${lane.label} ${dayYearText(point.id)}: ${text(point.value)}`}
          tip={(lane, point) => (
            <>
              <TipTitle>{`${lane.label}, ${dayYearText(point.id)}`}</TipTitle>
              <TipLine><TipFigure label={what} value={text(point.value)} /></TipLine>
              <TipLine><TipFigure label={`Median of ${plural(lane.points.length, "day")}`} value={lane.value} /></TipLine>
            </>
          )}
        />
      )}
    </RowFill>
  );
}
