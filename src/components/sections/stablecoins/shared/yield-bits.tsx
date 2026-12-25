"use client";

import type { NextPayment, Payment, ReserveYield } from "@/services/stable";
import { RowBar } from "./bits";
import { DAY_MS, dayMs, dayYearText, plural, usdText } from "./format";

/** The days between the reading and the expected day, on UTC dates. */
const daysTo = (day: string, readAt: number) => Math.round((dayMs(day) - Math.floor(readAt / DAY_MS) * DAY_MS) / DAY_MS);

/** "in 10 days", "today", or "not received yet": never "expected, 4 days ago". */
export function nextStateText(next: NextPayment, readAt: number | null): string {
  if (next.state === "late") return "not received yet";
  if (readAt === null) return "expected";
  const days = daysTo(next.expectedDay, readAt);
  return days <= 0 ? "expected today" : `in ${plural(days, "day")}`;
}
/** "expected 1 Jan 2027, not received yet" or "expected 1 Jan 2027, in 10 days". */
export const nextSentence = (next: NextPayment, readAt: number | null) => `expected ${dayYearText(dayMs(next.expectedDay))}, ${nextStateText(next, readAt)}`;
export const INFERRED_TEXT = (next: NextPayment) => `Dates inferred from the ${plural(next.paymentsSeen, "payment")} seen: ${next.rule.intervalDates} dates from ${dayYearText(dayMs(next.rule.firstDate))}, paid ${next.rule.payoutLagDays} days after`;

/** The payments as bars, oldest first: a glance, the amounts to the cent are on the Reserve yield page. */
export function PaymentBars({ figures, limit = 6 }: { figures: ReserveYield; limit?: number }) {
  const rows: Payment[] = figures.payments.slice(-limit);
  const max = Math.max(0, ...rows.map((row) => row.usd));
  return (
    <ul className="grid grid-cols-[auto_minmax(60px,1fr)_auto] items-center gap-x-3 text-[14px] leading-[18px]">
      {rows.map((row) => (
        <li key={row.paidAt} className="contents [&>*]:border-t [&>*]:border-border-subtle first:[&>*]:border-t-0">
          <span className="flex h-9 items-center whitespace-nowrap">{dayYearText(row.paidAt)}</span>
          <span className="flex h-9 items-center"><RowBar value={row.usd} max={max} /></span>
          <span className="mono flex h-9 items-center justify-end">{usdText(row.usd)}</span>
        </li>
      ))}
    </ul>
  );
}
