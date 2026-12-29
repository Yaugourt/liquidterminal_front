"use client";

import { LineChart, type LineChartProps } from "@/components/socle/charts/LineChart";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatUtcDay } from "@/lib/formatters/dateFormatting";
import { compactCount, formatCount } from "@/lib/formatters/numberFormatting";
import type { Hip4ActivityStep } from "@/services/hip4";
import { dayWithYear, perUserText } from "../labels";
import { axisSlots, fillsPerUser, splitSeries, type DaySlot } from "../model";

/** The most dates under an axis: the chart leaves out those a narrow box cannot hold. */
const DATES = 6;
const HEIGHT = 150;
/** Room for `2.0K` left of the first day. */
const GUTTER = 40;

/**
 * Distinct users per day and fills per user, one chart under the other over the same days. Two units, so two scales,
 * each from zero and each under its own name: never two scales on one plot. A dashed line marks the days the fills step
 * up, the same in both.
 */
export function UsersSplit({ slots, steps, rangeText }: { slots: readonly DaySlot[]; steps: readonly Hip4ActivityStep[]; rangeText: string }) {
  const { users, perUser } = splitSeries(slots);
  const marks = axisSlots(slots.length, DATES).map((index) => ({ index, label: formatUtcDay(slots[index].at) }));
  const stepped = slots.flatMap(({ at }, index) => (steps.some((step) => step.at === at) ? [{ index, at }] : []));

  const describe = (index: number) => {
    const { at, point } = slots[index];
    if (!point) return `${dayWithYear(at)}: no reading`;
    const ratio = fillsPerUser(point);
    return `${dayWithYear(at)}: ${formatCount(point.users)} users, ${ratio === null ? "no fills per user" : `${perUserText(ratio)} fills per user`}`;
  };

  const tip = (index: number) => {
    const slot = slots[index];
    if (!slot) return null;
    const { at, point } = slot;
    const ratio = point ? fillsPerUser(point) : null;
    return (
      <>
        <TipTitle>{`${dayWithYear(at)}, UTC day`}</TipTitle>
        {point ? (
          <>
            <TipLine>
              <TipFigure label="Users" value={formatCount(point.users)} />
              <TipFigure label="Fills per user" value={ratio === null ? "No user" : perUserText(ratio)} />
            </TipLine>
            <TipLine>
              <TipFigure label="Fills" value={formatCount(point.fills)} />
            </TipLine>
          </>
        ) : (
          "No reading"
        )}
      </>
    );
  };

  const events = stepped.map(({ index, at }) => ({ index, label: formatUtcDay(at) }));
  // An image has room for one of the two: it keeps the ratio, and its figures and its sentence give the users.
  const chart = (title: string, values: LineChartProps["values"], captureHide = false) => (
    <div data-capture-hide={captureHide ? "" : undefined}>
      <p className="mb-1 text-[12px] leading-4 text-text-secondary">{title}</p>
      <LineChart values={values} events={events} marks={marks} height={HEIGHT} gutter={GUTTER} formatValue={compactCount} label={`${title} over ${rangeText}. Arrow keys move from one day to the next.`} tip={tip} describe={describe} />
    </div>
  );

  return (
    <div className="space-y-4">
      {chart("Distinct users per day", users, true)}
      {chart("Fills per user, the day\u2019s average", perUser)}
    </div>
  );
}
