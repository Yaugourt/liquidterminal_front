import type { ReserveYield } from "@/services/hype";
import { DAY_MS, dayKey, dayMs, dayYearText, plural } from "./format";

/**
 * The next reserve payment, always "expected": Hyperliquid publishes no calendar, the date is inferred from the past
 * payments. Counted from the read, not from the visitor's clock. A date that is past with no payment says so.
 */
export function nextPayment(data: ReserveYield, readAt: number | null): { date: string; note: string; late: boolean } {
  const date = dayYearText(data.next.expectedDay);
  const left = readAt === null ? null : Math.round((dayMs(data.next.expectedDay) - dayMs(dayKey(readAt))) / DAY_MS);
  const late = data.next.overdue || (left !== null && left < 0);
  if (late) return { date, note: "not received yet", late };
  return { date, note: left === null ? "inferred from past payments" : left === 0 ? "the day of this reading" : `${plural(left, "day")} after this reading`, late };
}

/** The sentence of a Report and of a folded panel. */
export const nextPaymentText = (data: ReserveYield, readAt: number | null) => {
  const next = nextPayment(data, readAt);
  return next.late ? `expected ${next.date}, not received yet` : `expected ${next.date}`;
};
