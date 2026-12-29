"use client";

import { useMemo } from "react";
import { DotKey, DotRows, TickKey, type DotLane } from "@/components/socle/charts/DotRows";
import { TipFigure, TipTitle } from "@/components/socle/RowTip";
import { formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatCount, formatUsdAxis, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import { HOURS_DAYS, HOURS_MIN_DAYS, HOURS_WINDOW, hourText, type HoursOfMarket } from "../hours";

/** A lane per UTC hour, a dot per day, a tick at the median. Shared by the screen and the Report. */
export function HoursDots({ name, hours }: { name: string; hours: HoursOfMarket }) {
  const lanes = useMemo<DotLane[]>(
    () =>
      hours.lanes.map((lane) => ({
        id: String(lane.hour),
        label: hourText(lane.hour),
        sub: lane.values.length < HOURS_DAYS ? `${lane.values.length}/${HOURS_DAYS}` : undefined,
        points: lane.values.map((value) => ({ id: String(value.t), value: value.usd, tone: "accent" })),
        mark: lane.median,
        value: formatUsdFigure(lane.median),
      })),
    [hours]
  );
  return (
    <DotRows
      label={`${name}: estimated dollar volume by UTC hour over ${HOURS_DAYS} days, one dot a day, a tick at the median`}
      lanes={lanes}
      domain={[0, hours.top]}
      formatTick={formatUsdAxis}
      labelWidth={lanes.some((lane) => lane.sub) ? 64 : 40}
      valueWidth={52}
      valueHead="Median"
      laneHeight={20}
      tip={(lane, point) => (
        <>
          <TipTitle>
            {formatUtcDay(Number(point.id))}, {lane.label} UTC
          </TipTitle>
          <TipFigure label="Volume, estimate" value={formatUsdFigure(point.value)} />
          {lane.mark !== null && (
            <>
              <br />
              <TipFigure label={`Median of ${lane.points.length}`} value={lane.value} />
            </>
          )}
        </>
      )}
      describe={(lane, point) => `${formatUtcDay(Number(point.id))}, ${lane.label} UTC: ${formatUsdFigure(point.value)}${lane.mark === null ? "" : `, median ${lane.value}`}`}
    />
  );
}

/** The keys and the rules of the drawing: what a dot is, what is missing, what is past the scale, what the dollars are. */
export function HoursLegend({ hours }: { hours: HoursOfMarket }) {
  const missing = HOURS_WINDOW - hours.present;
  return (
    <>
      <DotKey tone="accent">One day</DotKey>
      <TickKey>Median, from {HOURS_MIN_DAYS} days</TickKey>
      {hours.above > 0 && (
        <DotKey tone="quiet" open>
          {formatCount(hours.above)} above the scale
        </DotKey>
      )}
      {missing > 0 && <span>{formatCount(missing)} of {HOURS_WINDOW} hours missing</span>}
      <span>Estimate: base volume of the hour × its closing price. Closed hours, UTC</span>
    </>
  );
}
