import type { CreditRow, FlowHour, LargestCredits } from "@/services/stable";

/*
 * What the charts of the Flows page compute. Only the HyperEVM route is read: none of these is the change of all the USDC
 * on Hyperliquid. Checked by `scripts/charts/stable-flows.check.mjs`.
 */

export interface NetPoint {
  at: number;
  /** Credited less sent out, from the start of the window to the end of this hour. */
  netUsd: number;
}

/** The net of the route added up hour after hour, from zero at the start of the window: not a balance. */
export function runningNet(hours: readonly FlowHour[]): NetPoint[] {
  let netUsd = 0;
  return hours.map((hour) => ({ at: hour.at, netUsd: (netUsd += hour.netUsd) }));
}

export interface CreditLane {
  id: "linked" | "others";
  rows: readonly CreditRow[];
  usd: number;
  medianUsd: number | null;
}
export interface LargeCredits {
  fromUsd: number;
  lanes: readonly CreditLane[];
  /** Credits of this size the answer does not give one by one. */
  notShown: number;
}

/** The large credits, those of the linked contract apart, as everywhere on the page. */
export function largeCredits({ fromUsd, total, rows }: LargestCredits): LargeCredits {
  const lane = (id: CreditLane["id"], own: readonly CreditRow[]): CreditLane => {
    const sorted = own.map((row) => row.usd).sort((a, b) => a - b);
    const half = Math.floor(sorted.length / 2);
    return { id, rows: own, usd: sorted.reduce((sum, usd) => sum + usd, 0), medianUsd: sorted.length === 0 ? null : sorted.length % 2 === 1 ? sorted[half] : (sorted[half - 1] + sorted[half]) / 2 };
  };
  return { fromUsd, lanes: [lane("others", rows.filter((row) => !row.linkedContract)), lane("linked", rows.filter((row) => row.linkedContract))], notShown: Math.max(0, total - rows.length) };
}
