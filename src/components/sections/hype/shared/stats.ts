export function medianOf(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const half = sorted.length >> 1;
  return sorted.length % 2 ? sorted[half] : (sorted[half - 1] + sorted[half]) / 2;
}

/** The scale stops just above the highest hundredth of the values (or one in `oneIn`) when they stand apart; the ones over it are held on the edge: they would flatten the others. */
export function heldTop(values: readonly number[], oneIn = 100): { cap: number; held: number } | null {
  const sorted = [...values].sort((a, b) => b - a);
  const k = Math.floor(sorted.length / oneIn);
  if (k === 0 || sorted[0] <= sorted[k] * 1.25) return null;
  const cap = sorted[k] * 1.04;
  return { cap, held: sorted.filter((value) => value > cap).length };
}
