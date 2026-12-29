"use client";

import { useMemo } from "react";
import { niceTicks } from "@/components/socle/charts/useMeasuredWidth";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatUsdAxis } from "@/lib/formatters/numberFormatting";
import { DotChart, type DotRule } from "../../shared/DotChart";
import { dayText, plural, usdText } from "../../shared/format";
import { hourText, type HoursOfDay } from "../model";

/** One dot per closed hour, in the column of its hour of the day, the days from left to right inside it. A mark on each column: its median. */
export function HoursChart({ view, height }: { view: HoursOfDay; height: number }) {
  const { hours, top } = view;
  const drawn = useMemo(
    () => ({
      dots: view.dots.map((dot) => ({ id: String(dot.at), x: dot.hour + 0.14 + 0.72 * dot.place, y: dot.usd, ink: "violet" as const })),
      x: { from: 0, to: 24, ticks: view.hours.map(({ hour }) => ({ at: hour + 0.5, text: String(hour).padStart(2, "0") })), name: "Hour of the day, UTC" },
      y: { from: 0, to: view.top.cap, ticks: niceTicks(0, view.top.cap, 4).map((at) => ({ at, text: formatUsdAxis(at) })) },
      columns: view.hours.map(({ hour }) => ({ id: String(hour), x: hour + 0.5 })),
      rules: view.hours.flatMap(({ hour, median }): DotRule[] => (median === null ? [] : [{ id: String(hour), from: [hour + 0.06, median], to: [hour + 0.94, median], look: "median" }])),
    }),
    [view]
  );
  const span = (hour: number) => `${hourText(hour)} to ${hourText((hour + 1) % 24)} UTC`;
  return (
    <DotChart
      {...drawn}
      height={height}
      radius={3}
      label={`Bought by the Assistance Fund in each closed hour from ${dayText(view.from)} to ${dayText(view.to)}, by hour of the UTC day, in dollars${top.held > 0 ? `, scale stopped at ${usdText(top.cap)}` : ""}`}
      describe={(i) => `${span(hours[i].hour)}: median ${usdText(hours[i].median)}, ${plural(hours[i].read, "hour")} read`}
      tip={(i) => {
        const { hour, median, lowest, highest, read, noPurchase } = hours[i];
        return (
          <>
            <TipTitle>{span(hour)}</TipTitle>
            <TipLine><TipFigure label="Median" value={usdText(median)} /></TipLine>
            <TipLine><TipFigure label="Lowest" value={usdText(lowest)} /></TipLine>
            <TipLine><TipFigure label="Highest" value={usdText(highest)} /></TipLine>
            <TipLine>{`${plural(read, "day")} read${noPurchase > 0 ? `, ${noPurchase} with no purchase` : ""}`}</TipLine>
          </>
        );
      }}
    />
  );
}
