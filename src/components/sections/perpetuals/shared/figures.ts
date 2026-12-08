/** A part over its whole, as a fraction; `null` when either is missing or the whole is 0. */
export function fractionOf(part: number | null, whole: number | null): number | null {
  return part === null || whole === null || whole === 0 ? null : part / whole;
}
