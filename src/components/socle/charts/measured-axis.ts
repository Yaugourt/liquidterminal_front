/** An axis in the units of what it measures, given by the caller: `DotChart` and `CurveChart`. */
export interface MeasuredAxis {
  from: number;
  to: number;
  ticks: readonly { at: number; text: string }[];
  /** Equal steps are equal ratios. Needs values above zero. */
  log?: boolean;
  /** What it measures, written at its end. */
  name?: string;
}

/** Where a value sits between the two ends, 0 to 1. A value past an end is held at that end. */
export function placeOn(axis: MeasuredAxis, value: number): number {
  const held = Math.min(axis.to, Math.max(axis.from, value));
  return axis.log ? Math.log(held / axis.from) / Math.log(axis.to / axis.from) : (held - axis.from) / (axis.to - axis.from || 1);
}

/**
 * The pale bar of a range and the dot inside it, px (`DotChart`, `range` rules): both get thinner as the ranges come closer,
 * so that one day stays apart from the next however many are stored, down to a bar of 1 px.
 */
export function rangeMarks(spots: readonly number[], width: number, radius: number): { width: number; radius: number } {
  const gap = Math.min(...spots.slice(1).map((spot, i) => Math.abs(spot - spots[i])));
  const thin = Math.max(1, Math.min(width, gap * 0.6));
  return { width: thin, radius: thin < width ? Math.max(1.5, Math.min(radius, thin / 2 + 0.5)) : radius };
}
