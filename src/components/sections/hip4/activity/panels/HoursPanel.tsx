"use client";

import { useState } from "react";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { ChartFill } from "@/components/socle/PanelView";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { Bars } from "@/components/socle/charts/Bars";
import { formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatRatio } from "@/lib/formatters/numberFormatting";
import type { Hip4ActivityHistory, Hip4ActivityHours, Hip4HoursPeriod } from "@/services/hip4";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { hourText, measureWords, MEASURES } from "../labels";
import { hourFacts, measureOf, type Measure } from "../model";
import type { Hip4HistoryRead } from "../read";

const pick = (answer: Hip4ActivityHistory) => answer.hours;
const EXPECTED = ["hypedexer"] as const;
const isEmpty = (data: Hip4ActivityHours) => data.month.days === 0 && data.week.days === 0;

type Period = "month" | "week";
const PERIODS: ReadonlyArray<{ value: Period; label: string }> = [
  { value: "month", label: "28 days" },
  { value: "week", label: "7 days" },
];

/** `30 Nov to 6 Dec, last 7 days`, or `25 Nov to 6 Dec, 12 days since the latest step` when the period was cut there. */
export function periodText(period: Hip4HoursPeriod): string {
  const days = `${period.days} ${period.days === 1 ? "day" : "days"}`;
  const span = `${formatUtcDay(period.from)} to ${formatUtcDay(period.to)}`;
  return period.cutAtStep ? `${span}, ${days} since the latest step` : `${span}, last ${days}`;
}

/**
 * The mean of each UTC hour of the day over the last 28 complete days or the last 7, never across a step: a mean over
 * two sides of one would describe no day that happened. The period is written under the title.
 */
export function HoursPanel({ read }: { read: Hip4HistoryRead }) {
  const phone = useIsPhone();
  const [measure, setMeasure] = useState<Measure>("fills");
  const [choice, setChoice] = useState<Period>("month");
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const data = read.data?.hours.data ?? null;
  const period = data ? data[choice] : null;
  const facts = period ? hourFacts(period, measure) : null;
  const words = measureWords(measure);
  const users = measure === "users";

  return (
    <Panel
      id="hip4-activity-hours"
      title="When in the day"
      suffix={period && period.days > 0 ? periodText(period) : "mean per UTC hour"}
      controlWraps
      control={
        <span className="flex flex-wrap items-center gap-2">
          <PanelSegment label="Measure of the hours" options={MEASURES} value={measure} onChange={setMeasure} />
          <PanelSegment label="Period of the hours" options={PERIODS} value={choice} onChange={setChoice} />
        </span>
      }
      capture={{
        filename: "hip4-activity-hours",
        claim: facts && period ? `The busiest UTC hour of HIP-4 by ${words.label.toLowerCase()} is ${hourText(facts.busiest.hour)}, over ${period.days} days.` : undefined,
      }}
      figures={
        facts && (
          <Figures>
            <Figure label="Busiest hour, UTC" value={hourText(facts.busiest.hour)} sub={`${words.text(facts.busiest.value)} ${users ? "users" : "an hour"}`} />
            <Figure label="Quietest hour, UTC" size="sm" value={hourText(facts.quietest.hour)} sub={`${words.text(facts.quietest.value)} ${users ? "users" : "an hour"}`} />
            {facts.ratio !== null && <Figure label="Busiest over quietest" size="sm" value={formatRatio(facts.ratio)} sub="ratio of the two means" />}
          </Figures>
        )
      }
      legend={
        <Legend
          items={[
            { label: users ? "Mean distinct users in the hour" : `${words.head} in the hour, mean of the days`, tone: "hip3" },
            // A phone's panel hides the words under the title: the period is said here too.
            ...(phone && period ? [{ label: periodText(period) }] : []),
          ]}
        />
      }
      emptyLabel="No complete day yet"
      skeleton="block"
      reserveHeight={240}
      {...state}
    >
      {period && period.days > 0 ? (
        <ChartFill height={200}>
          {(height) => (
            <Bars
              height={height}
              label={`${words.head} by UTC hour, mean over ${periodText(period)}`}
              from="start"
              minEvery={3}
              bars={period.hours.map((entry) => ({ key: String(entry.hour), value: measureOf(entry.mean, measure) }))}
              axisText={words.axis}
              slotText={(index) => hourText(period.hours[index]?.hour ?? 0)}
              tip={(index) => {
                const entry = period.hours[index];
                return entry ? (
                  <>
                    <TipTitle>{`${hourText(entry.hour)} to ${hourText((entry.hour + 1) % 24)} UTC`}</TipTitle>
                    <TipLine>
                      <TipFigure label="Mean" value={words.text(measureOf(entry.mean, measure))} />
                    </TipLine>
                    <TipLine>
                      <TipFigure label="Lowest day" value={words.text(measureOf(entry.low, measure))} />
                      <TipFigure label="Highest day" value={words.text(measureOf(entry.high, measure))} />
                    </TipLine>
                  </>
                ) : null;
              }}
            />
          )}
        </ChartFill>
      ) : (
        // One period can be empty while the other is not: the day of a step has no complete day after it yet.
        <p className="py-10 text-center text-[13px] text-text-secondary">No complete day in this period yet</p>
      )}
    </Panel>
  );
}
