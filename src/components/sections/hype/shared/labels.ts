import type { HypeBlock, IncomeOrigin, OriginMeta } from "@/services/hype";
import type { InkId } from "./ink";

export const ORIGIN_LABEL: Record<IncomeOrigin, string> = {
  perp: "Perps",
  spot: "Spot (est.)",
  hip4: "HIP-4",
  hip1: "Spot auctions",
  hip3: "HIP-3 auctions (est.)",
  priority: "Priority burned (est.)",
  reserve: "Reserve yield",
};

/** The same names inside a sentence. */
const ORIGIN_NAME: Record<IncomeOrigin, string> = {
  perp: "perp fees",
  spot: "spot fees",
  hip4: "HIP-4 fees",
  hip1: "spot auctions",
  hip3: "HIP-3 auctions",
  priority: "priority fees",
  reserve: "reserve yield",
};
/** "HIP-4 fees, HIP-3 auctions and priority fees", always in the order of the legends. */
export function originNames(origins: readonly IncomeOrigin[]): string {
  const names = (Object.keys(ORIGIN_NAME) as IncomeOrigin[]).filter((origin) => origins.includes(origin)).map((origin) => ORIGIN_NAME[origin]);
  return names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}` : (names[0] ?? "");
}

/** The colour of an origin, the same on every chart. An estimated origin is always hatched, whatever the chart. */
export const ORIGIN_INK: Record<IncomeOrigin, { ink: InkId; estimated: boolean }> = {
  perp: { ink: "blue", estimated: false },
  spot: { ink: "blue", estimated: true },
  hip4: { ink: "indigo", estimated: false },
  hip1: { ink: "violet", estimated: false },
  hip3: { ink: "violet", estimated: true },
  priority: { ink: "amber", estimated: true },
  reserve: { ink: "white", estimated: false },
};

export const RULE_TEXT: Record<OriginMeta["rule"], string> = {
  counted: "as counted",
  paid: "as paid",
  doubledShare: "protocol share doubled",
  dayClose: "HYPE at each day's close",
  paidAndDayClose: "HYPE sales at the close",
};

/** Why a figure or a day is missing, in words. A code this version does not know gives the plain sentence. */
const REASON_TEXT: Record<string, string> = {
  HYPE_RECIPIENT_NOT_PUBLISHED: "Not published",
  HYPE_ORIGIN_BEFORE_FIRST_DAY: "The window ends before the first day known of this origin",
  HYPE_ORIGIN_NOT_READ: "This origin was not read",
  HYPE_DAY_BEYOND_FREE_HISTORY: "Older than what the source returns",
  HYPE_DAY_INCOMPLETE: "Read in part only",
  HYPE_DAY_UNVERIFIED: "Read, but its buys could not be told from duplicates",
  HYPE_DAY_NOT_READ_YET: "Not read yet",
};
export const reasonText = (code: string | null | undefined) => (code && REASON_TEXT[code]) || "Not read";

/** The reasons of a block a visitor needs beside the figures; the panels say the counts of days themselves. */
const NOTE_TEXT: Record<string, string> = {
  HYPE_FUND_TODAY_NO_DATA: "The day in progress was not read",
  HYPE_FUND_DAYS_NO_DATA: "No stored day of the fund could be read",
  HYPE_FUND_FILLS_UNVERIFIED: "Days whose buys could not be verified are in no total",
  HYPE_INCOME_ORIGIN_NOT_READ: "At least one origin was not read: the totals lack it",
  HYPE_INCOME_BEHIND: "The income data stops before yesterday",
  HYPE_INCOME_DAYS_INCOMPLETE: "Days that lack an origin are in no mean",
  HYPE_INCOME_HIP3_MAY_BE_CUT: "Older HIP-3 auctions may be missing",
  HYPE_INCOME_HIP1_READ_TIME_UNKNOWN: "Read time of the spot auctions not known yet",
  HYPE_TOKEN_NO_DATA: "The token's supply was not read",
  HYPE_FUND_NO_DATA: "The fund's balance was not read",
  HYPE_SYSTEM_NO_DATA: "The system address was not read",
  HYPE_VALIDATORS_NO_DATA: "The validators were not read",
  HYPE_DELEGATIONS_NO_DATA: "The delegations were not read",
  HYPE_CANDLES_NO_DATA: "The daily closes were not read",
  HYPE_VOLUME_NO_DATA: "The volume of at least one day was not read",
  HYPE_RANGE_NO_DATA: "The highest and lowest prices of at least one day were not read",
};
export const blockNotes = (block: HypeBlock<unknown> | null | undefined): string[] => (block?.reasons ?? []).flatMap((code) => NOTE_TEXT[code] ?? []);

/** The size classes of the fund's executions, in HYPE. */
export const SIZE_LABEL = { lt1: "Under 1", "1to10": "1 to 10", "10to50": "10 to 50", "50to100": "50 to 100", gte100: "100 and over" } as const;
