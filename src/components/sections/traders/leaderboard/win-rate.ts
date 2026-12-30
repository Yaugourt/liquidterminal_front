import type { WinRate, WinRateSide, WinRateTrader } from "@/services/traders/win-rate";

/* The win rate against the result, pure: the dots, the scale of the results and the sentence of the claim. */

export interface WinRateDot extends WinRateTrader {
  /** Past the scale: held at its edge, a ring. */
  held: boolean;
}

/**
 * One dot per address, from the lowest win rate to the highest. The scale of the results holds nine addresses in ten: one
 * exceptional result would flatten all the others on zero.
 */
export function winRateDots(data: WinRate): { dots: WinRateDot[]; bound: number } {
  const sizes = data.traders.map((row) => Math.abs(row.result)).sort((a, b) => a - b);
  const most = sizes[sizes.length - 1] ?? 0;
  const ninth = sizes[Math.ceil(sizes.length * 0.9) - 1] ?? 0;
  // Nothing is held when the largest result is not far from the others.
  const bound = most <= ninth * 2 ? most : ninth * 1.25;
  return { dots: [...data.traders].sort((a, b) => a.winRate - b.winRate || a.result - b.result).map((row) => ({ ...row, held: Math.abs(row.result) > bound })), bound: bound || 1 };
}

const sideText = (side: WinRateSide, who: string) => `${side.gained} of the ${side.traders} ${who} earned`;
/** Null when no address won more than half of its trades. */
export const winRateClaim = (data: WinRate): string | null =>
  data.often.traders === 0 ? null : `${sideText(data.often, "addresses that won more than half of their trades")}${data.others.traders > 0 ? `, and ${sideText(data.others, "others")}` : ""}, over ${data.hours} hours.`;
