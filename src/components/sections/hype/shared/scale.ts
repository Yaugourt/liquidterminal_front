/**
 * The top of a chart's scale. When one bar, or a few, stand apart from the rest (one and a half times the next one or
 * more), the scale stops just above the rest and those bars are drawn broken, with their true total written above. Without
 * such a gap the tallest bar is the top.
 */
export function chartCap(totals: readonly number[]): { cap: number; broken: boolean } {
  const sorted = totals.filter((v) => v > 0).sort((a, b) => b - a);
  if (sorted.length === 0) return { cap: 1, broken: false };
  const most = Math.max(1, Math.floor(sorted.length * 0.05));
  let at = 0;
  let best = 1.5;
  for (let k = 1; k <= Math.min(most + 2, sorted.length - 3); k++) {
    const ratio = sorted[k - 1] / sorted[k];
    if (ratio >= best) {
      best = ratio;
      at = k;
    }
  }
  return { cap: sorted[at] * 1.08, broken: at > 0 };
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
