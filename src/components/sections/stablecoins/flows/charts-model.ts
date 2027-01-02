import type { CreditRow, FlowHour, FlowsGlance, LargestCredits } from "@/services/stable";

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

export interface ReceiverRow {
  id: "linked" | "others";
  label: string;
  usd: number;
  credits: number;
  share: number | null;
  accounts: number;
  /** Null without a credit. */
  averageUsd: number | null;
  /** The credits of the large size; null when the answer does not give every one of them one by one. */
  large: { credits: number; usd: number } | null;
}

/** The linked contract against every other account, over the window. */
export function receiverRows(d: FlowsGlance, largest: LargestCredits | null = null): ReceiverRow[] {
  const { toLinkedContract: linked } = d;
  const facts = largest ? largeCredits(largest) : null;
  const row = (id: ReceiverRow["id"], label: string, usd: number, credits: number, share: number | null, accounts: number): ReceiverRow => {
    const lane = facts && facts.notShown === 0 ? facts.lanes.find((one) => one.id === id) : undefined;
    return { id, label, usd, credits, share, accounts, averageUsd: credits > 0 ? usd / credits : null, large: lane ? { credits: lane.rows.length, usd: lane.usd } : null };
  };
  const rest = d.usd - linked.usd;
  const linkedAccounts = linked.credits > 0 ? 1 : 0;
  return [
    row("linked", "Linked contract", linked.usd, linked.credits, linked.shareOfWindow, linkedAccounts),
    row("others", "Other accounts", rest, d.credits - linked.credits, d.usd > 0 ? rest / d.usd : null, d.receivingAccounts - linkedAccounts),
  ];
}
