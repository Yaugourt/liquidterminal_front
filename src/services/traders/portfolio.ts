import * as z from "@/lib/zod-mini";
import { fetchPortfolio } from "@/services/explorer/address/api";
import type { FileWindow } from "./types";

/**
 * Where an account's result comes from, from Hyperliquid's own `portfolio` answer (POST /info, weight 20, about 30 KB):
 * one read gives the four windows, each for the whole account and for its perpetuals alone. Asked by the visitor's
 * browser, only for the accounts drawn, once: no credit, and no weight on the backend (docs/DATA_BUDGET.md, FR-D-14).
 */

const period = z.object({ pnlHistory: z.array(z.tuple([z.number(), z.string()])) });
const answerSchema = z.array(z.tuple([z.string(), period]));

/** Both parts over one window, dollars, and the running result of the whole account (epoch ms, dollars). */
export interface ResultOrigin {
  total: number;
  perps: number;
  /** Total less perpetuals: spot balances and whatever else Hyperliquid counts in the account. */
  outside: number;
  path: Array<{ time: number; value: number }>;
}
export interface AccountPortfolio {
  address: string;
  readAt: number;
  windows: Record<FileWindow, ResultOrigin | null>;
}

const KEYS: Record<FileWindow, { all: string; perps: string }> = {
  day: { all: "day", perps: "perpDay" },
  week: { all: "week", perps: "perpWeek" },
  month: { all: "month", perps: "perpMonth" },
  allTime: { all: "allTime", perps: "perpAllTime" },
};

/** The answer of one account, checked, as the page uses it. A window Hyperliquid gives no point for is `null`. */
export function parsePortfolio(address: string, raw: unknown, readAt: number): AccountPortfolio {
  const periods = new Map(answerSchema.parse(raw));
  const path = (key: string) => (periods.get(key)?.pnlHistory ?? []).map(([time, value]) => ({ time, value: Number(value) })).filter((point) => Number.isFinite(point.value));
  const origin = (window: FileWindow): ResultOrigin | null => {
    const all = path(KEYS[window].all);
    const perps = path(KEYS[window].perps);
    if (all.length === 0 || perps.length === 0) return null;
    const total = all[all.length - 1].value;
    const part = perps[perps.length - 1].value;
    return { total, perps: part, outside: total - part, path: all };
  };
  return { address, readAt, windows: { day: origin("day"), week: origin("week"), month: origin("month"), allTime: origin("allTime") } };
}

/** An account already read is not asked again for this long: a change of window, order or tab costs nothing. */
export const PORTFOLIO_KEEP_MS = 300_000;
/** Accounts kept; the oldest read leaves first. */
const KEPT_MAX = 50;
const kept = new Map<string, AccountPortfolio>();

async function readOne(address: string): Promise<AccountPortfolio> {
  const copy = kept.get(address);
  if (copy && Date.now() - copy.readAt < PORTFOLIO_KEEP_MS) return copy;
  const read = parsePortfolio(address, await fetchPortfolio(address), Date.now());
  kept.delete(address);
  kept.set(address, read);
  if (kept.size > KEPT_MAX) kept.delete(kept.keys().next().value as string);
  return read;
}

/** The accounts that could be read, in the order asked. Throws only when none could. */
export async function fetchPortfolios(addresses: readonly string[]): Promise<AccountPortfolio[]> {
  const results = await Promise.allSettled(addresses.map(readOne));
  const read = results.flatMap((result) => (result.status === "fulfilled" ? [result.value] : []));
  if (read.length === 0 && addresses.length > 0) throw results[0].status === "rejected" ? results[0].reason : new Error("No account could be read");
  return read;
}
