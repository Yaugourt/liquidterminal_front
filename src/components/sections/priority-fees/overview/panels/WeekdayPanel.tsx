"use client";

import { useMemo } from "react";
import { ArrowKey, DotKey, DotRows, TickKey, type DotLane } from "@/components/socle/charts/DotRows";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { useIsPhone } from "@/components/socle/PhoneFold";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatUtcDay } from "@/lib/formatters/dateFormatting";
import type { PriorityFeesOverview } from "@/services/priority-fees";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { WEEKDAYS } from "../../../traders/activity/model";
import { EvenFill } from "../../shared/Twin";
import { WEEKDAY_RECENT, weekdayBurn, type WeekdayBurn } from "../charts-model";
import { countText, hypeText } from "../model";
import type { PfRead } from "../read";

const EXPECTED = ["hypedexer"] as const;
const pick = (answer: PriorityFeesOverview) => answer.daily;
/** The scale of the drawing: 20 px above the lanes, 24 under. */
const FRAME = 44;
const LANE_MIN = 26;
const axisText = (hype: number) => (hype >= 1000 ? `${Number((hype / 1000).toFixed(1))}K` : String(hype));

/** One dot a full day, a lane a weekday, a tick at the median. A day past the end of the scale is an open dot on it. */
export function WeekdayBurnDots({ burn, height }: { burn: WeekdayBurn; height: number }) {
  const phone = useIsPhone();
  const lanes = useMemo(
    () =>
      burn.lanes.map((lane): DotLane => ({
        id: String(lane.weekday),
        label: phone ? WEEKDAYS[lane.weekday].slice(0, 3) : WEEKDAYS[lane.weekday],
        sub: phone ? undefined : `${lane.days.length} days`,
        points: lane.days.map((day) => ({ id: day.day, value: day.hype, tone: day.recent ? "accent" : "quiet" })),
        mark: lane.median,
        value: hypeText(lane.median),
      })),
    [burn, phone]
  );
  const nameOf = (lane: DotLane) => WEEKDAYS[Number(lane.id)];
  return (
    <DotRows
      lanes={lanes}
      domain={[0, burn.top]}
      formatTick={axisText}
      labelWidth={phone ? 32 : 132}
      valueWidth={56}
      valueHead="Median"
      laneHeight={Math.max(LANE_MIN, Math.floor((height - FRAME) / 7))}
      label={`HYPE burned as order priority on each full UTC day, by weekday, ${formatUtcDay(burn.from)} to ${formatUtcDay(burn.to)}`}
      describe={(lane, point) => `${nameOf(lane)} ${formatUtcDay(point.id)}: ${hypeText(point.value)} HYPE, median of the weekday ${lane.value}`}
      tip={(lane, point) => (
        <>
          <TipTitle>{`${nameOf(lane)} ${formatUtcDay(point.id)}`}</TipTitle>
          <TipLine><TipFigure label="Burned" value={`${hypeText(point.value)} HYPE`} /></TipLine>
          <TipLine><TipFigure label={`${nameOf(lane)} median`} value={`${lane.value} HYPE`} /></TipLine>
        </>
      )}
    />
  );
}

/** Which days is speed bought? The daily burn of the last weeks, a dot a day: a habit of the weekday, or one large day. */
export function WeekdayPanel({ read, height }: { read: PfRead; height: number }) {
  const phone = useIsPhone();
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty: (data) => weekdayBurn(data.days) === null });
  const daily = read.data?.daily.data ?? null;
  const burn = useMemo(() => (daily ? weekdayBurn(daily.days) : null), [daily]);
  return (
    <Panel
      id="pf-weekday"
      title="Which days is speed bought?"
      suffix={burn && !phone ? `${countText(burn.days)} full days, UTC` : undefined}
      capture={{ filename: "priority-burn-by-weekday" }}
      figures={
        burn && (
          <Figures>
            <Figure label={`Median ${WEEKDAYS[burn.highest.weekday]}, the highest`} value={`${hypeText(burn.highest.median)} HYPE`} sub="order priority burned" />
            <Figure label={`Median ${WEEKDAYS[burn.lowest.weekday]}, the lowest`} size="sm" value={`${hypeText(burn.lowest.median)} HYPE`} />
          </Figures>
        )
      }
      legend={
        burn && (
          <Legend className="!whitespace-normal">
            <DotKey tone="quiet">A full UTC day</DotKey>
            <DotKey tone="accent">{`One of the last ${WEEKDAY_RECENT}`}</DotKey>
            <TickKey>Median of the weekday</TickKey>
            {burn.above > 0 && <DotKey tone="quiet" open>{`${burn.above} ${burn.above === 1 ? "day" : "days"} above the scale, held at its end`}</DotKey>}
            {burn.lanes.some((lane) => lane.median > burn.top) && <ArrowKey>Median above the scale</ArrowKey>}
          </Legend>
        )
      }
      emptyLabel="Too few full days to compare"
      skeleton="block"
      reserveHeight={height}
      {...state}
    >
      {burn && <EvenFill height={height}>{(tall) => <WeekdayBurnDots burn={burn} height={tall} />}</EvenFill>}
    </Panel>
  );
}
