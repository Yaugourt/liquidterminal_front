"use client";

import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatUtcDay } from "@/lib/formatters/dateFormatting";
import { LinesChart } from "../../../hype/shared/LinesChart";
import { countText, shareText, type PriorityUse } from "../model";

/** A title, and the space between the two charts, px. */
const HEAD = 24;
const GAP = 16;
/** Under this height the marks of a scale sit on one another: the first chart is then drawn alone (the image of a panel has room for one). */
const LEAST = 90;

/** How many of two charts under one another `height` holds, and the height of each, titles taken out. */
export function stackOf(height: number): { shown: 1 | 2; each: number } {
  const each = Math.floor((height - 2 * HEAD - GAP) / 2);
  return each < LEAST ? { shown: 1, each: height - HEAD } : { shown: 2, each };
}

/** The two lines, one over the other on the same days: a share and a count do not share a scale. `height` is that of the two together. */
export function UseCharts({ use, height }: { use: PriorityUse; height: number }) {
  const { days } = use;
  const words = (index: number) => {
    const { day, share, payers } = days[index];
    return share === null || payers === null ? `${formatUtcDay(day)}: not counted` : `${formatUtcDay(day)}: ${shareText(share)} of the fills paid, ${countText(payers)} addresses`;
  };
  const tip = (index: number) => {
    const { day, share, payers, fills, allFills } = days[index];
    return (
      <>
        <TipTitle>{formatUtcDay(day)}</TipTitle>
        {share === null || payers === null ? (
          <TipLine>The fills and addresses of this day were not counted</TipLine>
        ) : (
          <>
            <TipLine><TipFigure label="Fills that paid" value={shareText(share)} /></TipLine>
            <TipLine>{`${countText(fills)} of ${countText(allFills)} fills`}</TipLine>
            <TipLine><TipFigure label="Addresses that paid" value={countText(payers)} /></TipLine>
          </>
        )}
      </>
    );
  };
  const span = `${formatUtcDay(days[0].day)} to ${formatUtcDay(days[days.length - 1].day)}`;
  const charts = [
    { id: "share", title: "Share of the fills that paid", values: days.map((day) => day.share), format: (value: number) => `${Number((value * 100).toFixed(1))}%` },
    { id: "payers", title: "Addresses that paid", values: days.map((day) => day.payers), format: (value: number) => countText(value) },
  ];
  const { shown, each } = stackOf(height);
  return (
    <div data-chart="pf-use" className="grid gap-4">
      {charts.slice(0, shown).map((chart) => (
        <div key={chart.id} className="min-w-0">
          <h3 className="mb-1 text-[13px] font-medium leading-5">{chart.title}</h3>
          <LinesChart days={days.map((day) => day.day)} series={[{ id: chart.id, ink: "white", values: chart.values }]} scale="zero" axisText={chart.format} tip={tip} describe={words} label={`${chart.title} per full UTC day, ${span}`} height={each} />
        </div>
      ))}
    </div>
  );
}
