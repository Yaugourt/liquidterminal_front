/** The middle value of those read, or null when there is none. In its own file, without imports: the contract checks load it alone. */
export function medianOf(values: ReadonlyArray<number | null>): number | null {
  const real = values.filter((value): value is number => value !== null).sort((a, b) => a - b);
  if (real.length === 0) return null;
  const mid = Math.floor(real.length / 2);
  return real.length % 2 === 1 ? real[mid] : (real[mid - 1] + real[mid]) / 2;
}
