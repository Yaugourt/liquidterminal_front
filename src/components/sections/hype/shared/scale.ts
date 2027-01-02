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
 * The slots of a time axis that carry their mark, counted back from the newest one, as many as fit `markPx` apart. A run of
 * slots with the same mark (the days of a month, named by the month) is marked once, under its first slot.
 */
export function markedSlots(marks: readonly string[], step: number, markPx: number): Set<number> {
  const shown = new Set<number>();
  if (step <= 0) return shown;
  let last = Number.POSITIVE_INFINITY;
  for (let i = marks.length - 1; i >= 0; i -= 1) {
    if (marks[i] === marks[i - 1] || (last - i) * step < markPx) continue;
    shown.add(i);
    last = i;
  }
  return shown;
}
