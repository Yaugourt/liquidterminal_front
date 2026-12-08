import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import type { HeatPaint } from "@/components/socle/charts/HeatGrid";
import { formatUtcClock, formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatFunding, formatFundingYear } from "@/lib/formatters/numberFormatting";
import { marketText } from "../shared/labels";
import { heatCellFacts, heatLevel, SIDE_WORDS, type HeatFigures } from "./heat-model";

/**
 * What the heat grid of the Screen and the one of the Report share: how a rate is painted, what a screen reader
 * hears for a cell and what its tip says. The side is the hue (`shorts` the series hue, the other two the ink)
 * and the size the strength, on the scale the legend draws.
 */

/** `8 Dec, 03:00 UTC`: an hour of the grid, as every tip and sentence writes it. */
export const hourText = (time: number) => `${formatUtcDay(time)}, ${formatUtcClock(time)} UTC`;

/** The marks of a time axis written as the axis prints them: the day of each. */
export const axisLabels = (marks: ReadonlyArray<{ index: number; time: number }>) => marks.map((mark) => ({ index: mark.index, label: formatUtcDay(mark.time) }));

/** The paint of one rate; `null` for an hour with no rate (no cell). */
export function paintOf(rate: number | null | undefined): HeatPaint | null {
  if (rate === null || rate === undefined) return null;
  const level = heatLevel(rate);
  return { tone: level.side === "shorts" ? "series" : "ink", strength: level.strength };
}

export function describeCell(figures: HeatFigures, row: number, column: number): string {
  const facts = heatCellFacts(figures.rows[row], figures.times, column);
  if (facts.rate === null) return `${marketText(facts.market)}, ${hourText(facts.time)}, no rate`;
  return `${marketText(facts.market)}, ${hourText(facts.time)}, ${formatFundingYear(facts.rate)} a year, ${SIDE_WORDS[facts.side ?? "zero"].toLowerCase()}, ${facts.source?.toLowerCase()}`;
}

export function HeatTip({ figures, row, column }: { figures: HeatFigures; row: number; column: number }) {
  const facts = heatCellFacts(figures.rows[row], figures.times, column);
  return (
    <>
      <TipTitle>{marketText(facts.market)}</TipTitle>
      <TipLine>
        <span className="text-text-secondary">{hourText(facts.time)}</span>
      </TipLine>
      {facts.rate === null ? (
        <TipLine>
          <TipFigure label="Rate" value={figures.rows[row].hasData ? "none this hour" : "no data in this window"} />
        </TipLine>
      ) : (
        <>
          <TipLine>
            <TipFigure label="Per year" value={formatFundingYear(facts.rate)} />
            <TipFigure label="Hourly" value={formatFunding(facts.rate)} />
          </TipLine>
          <TipLine>
            <TipFigure label="Side" value={SIDE_WORDS[facts.side ?? "zero"]} />
            <TipFigure label="Rate" value={facts.source ?? ""} />
          </TipLine>
        </>
      )}
    </>
  );
}
