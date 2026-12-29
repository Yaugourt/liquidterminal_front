import type { Hip3RegistrationsByMonth } from "@/services/hip3";
import { lastFullMonth, monthParts, type MonthParts } from "../shared/months";

/** The pure model of the chart of the HIP-3 Auctions tab: the attempts to register a market, month by month. */

export interface Attempts extends MonthParts {
  months: string[];
  registered: number[];
  failed: number[];
  totalRegistered: number;
  totalFailed: number;
  /** Failed over all attempts, null with none. */
  failedShare: number | null;
  firstAt: number | null;
  lastFull: number | null;
}

/** Every attempt kept, by month. The window of the page does not apply. Null with no month. */
export function attemptsByMonth(data: Hip3RegistrationsByMonth, readAt: number | null): Attempts | null {
  const { months, firstAt } = data;
  if (months.length === 0) return null;
  const registered = months.map((_, i) => data.registered[i] ?? 0);
  const failed = months.map((_, i) => data.failed[i] ?? 0);
  const totalRegistered = registered.reduce((sum, n) => sum + n, 0);
  const totalFailed = failed.reduce((sum, n) => sum + n, 0);
  const parts = monthParts(months, firstAt, readAt);
  return {
    ...parts,
    months: [...months],
    registered,
    failed,
    totalRegistered,
    totalFailed,
    failedShare: totalRegistered + totalFailed > 0 ? totalFailed / (totalRegistered + totalFailed) : null,
    firstAt,
    lastFull: lastFullMonth(months, parts),
  };
}
