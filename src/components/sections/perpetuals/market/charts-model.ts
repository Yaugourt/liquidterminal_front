import type { OiSeries } from "@/services/perps";
import { MIN_HOURS_TO_DRAW, seriesFigures, type SeriesFigures } from "./series";

/**
 * What the chart added to a market's page draws: its open interest in its own unit, from the history the open interest
 * chart already reads. In dollars a rise can be the price alone; in coins it is positions. Pure: no HTTP layer, so
 * `scripts/charts/perpetuals-market.check.mjs` runs it on the recorded answers.
 */
export function coinFigures(series: OiSeries): SeriesFigures | null {
  if (series.oiUnits === null) return null;
  const figures = seriesFigures(series.times, series.oiUnits);
  return figures.present < MIN_HOURS_TO_DRAW ? null : figures;
}
