/**
 * Turnover: a day's dollar volume (the 24 hours to its 23:00 UTC sample) over the open interest at that same hour. Pure,
 * shared by the Overview (HIP-3 as a whole) and the DEXs tab (each DEX).
 */

/** Under this open interest a day has no turnover: a book of a few thousand dollars turns over at any ratio. */
export const TURNOVER_OI_FLOOR_USD = 1_000_000;

/** `null` when either figure is missing, when nothing is open, or when the open interest is under `floorUsd`. A real 0 volume is 0. */
export function turnoverOf(volumeUsd: number | null | undefined, oiUsd: number | null | undefined, floorUsd = 0): number | null {
  if (volumeUsd === null || volumeUsd === undefined || oiUsd === null || oiUsd === undefined || oiUsd <= 0 || oiUsd < floorUsd) return null;
  return volumeUsd / oiUsd;
}

/** `0.50×`: how many times the open interest was traded. A ratio that is not zero never reads `0.00×`. */
export const turnoverText = (value: number) => (value > 0 && value < 0.005 ? "<0.01×" : `${value.toFixed(2)}×`);

/** The median of a list, null when it is empty. */
export function medianOf(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const half = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[half] : (sorted[half - 1] + sorted[half]) / 2;
}

/** A mark every week (every day or two on a short record), counted back from the last day, for a time axis of UTC days. */
export function dayMarks(days: readonly string[], format: (day: string) => string): Array<{ index: number; label: string }> {
  const every = days.length > 14 ? 7 : days.length > 7 ? 2 : 1;
  return days.flatMap((day, index) => ((days.length - 1 - index) % every === 0 ? [{ index, label: format(day) }] : []));
}
