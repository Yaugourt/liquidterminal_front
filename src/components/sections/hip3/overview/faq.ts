import type { FaqEntry } from "@/components/socle/Faq";

/**
 * The questions of the HIP-3 Overview. The answers describe how the service reads the figures, so they say nothing a
 * panel does not do: the history is the service's own daily table, a dash is a figure not read, the auction price is the
 * rule of the auction applied at the time of the read.
 */
const HIP3_FAQ: readonly FaqEntry[] = [
  {
    q: "What is a HIP-3 DEX?",
    a: "A set of perpetual markets run by a builder on Hyperliquid, with its own order books, margin and settings. The builder wins the deploy auction to open it and sets the oracle price, the open interest caps and the fee scale.",
  },
  {
    q: "What does halted mean?",
    a: "A DEX is halted when none of its markets can be traded. Its volume and open interest are 0, not missing. A halted market keeps its place and can restart. The date a DEX stopped is shown only where the service saw it stop.",
  },
  {
    q: "How is the oracle gap computed?",
    a: "For each live market, the mark price minus the oracle price over the oracle price, in basis points, as an absolute value. The weighted figure weighs each market by its open interest in dollars. When removing one market would flip the weighted average or move it by more than half its value, the page leads with the weighted median instead and says so.",
  },
  {
    q: "How is the volume history built?",
    a: "The service stores the volume and open interest of every HIP-3 DEX once a day. The volume of a UTC day is the rolling 24 hours at the end of that day; the open interest is its level at that moment. The day in progress is a lighter bar and is left out of every total. Days before the service began to record have no bar, and the panel says since when it recorded.",
  },
  {
    q: "What does a dash mean?",
    a: "A figure the service could not read, with the reason in its tooltip. It is never a zero: a real zero, such as the volume of a halted DEX, is written 0. A block that cannot be read at all is one line saying so, not an empty box.",
  },
  {
    q: "Where does the price of the auction come from?",
    a: "The auction starts at a price, falls in a straight line to its floor over the length of the slot, and the page shows the price at the time of the read, not a running clock. The next slot starts at twice the price the last one cleared at, or at the floor after a slot nobody took.",
  },
];

/** The questions of the two charts whose data is a paid read: each is asked only once its panel has figures. */
export const OFF_HOURS_FAQ: FaqEntry = {
  q: "When is volume counted as traded while New York is closed?",
  a: "Outside 9:30 to 16:00 in New York on the days the New York Stock Exchange opens, after 13:00 on its early closes, and all of a weekend or an exchange holiday. The candles are hourly and cannot split 9:30, so the whole 9:00 hour is counted as open: the closed share is never too high.",
};

export const NEW_MARKET_FAQ: FaqEntry = {
  q: "How is the volume after listing measured?",
  a: "Day 1 is the first whole UTC day after the market's registration, and day 7, 30 and 90 are counted from the listing day the same way. A day comes from the service's own hourly record when it covers it, else from a daily candle, whose volume in units is multiplied by its closing price.",
};

const SHARE_FAQ: readonly FaqEntry[] = [
  {
    q: "How is the share of HIP-3 over time computed?",
    a: "Once a UTC day, from the last hourly record of the day: the rolling 24 hour volume of each perp market at that moment, and its open interest. The share is the HIP-3 markets over all perp markets, native and HIP-3. A day the service did not record, or one where markets that trade on the days around it are missing and hold too much of the native or HIP-3 total to leave out, has no point: it is not a zero. A market that really stops trading is accepted as gone once it has been away from the record for a week.",
  },
  {
    q: "Which categories are used for past days?",
    a: "Today's. The service applies the current category list of Hyperliquid to every day shown, so a market that was filed differently in the past appears under its category of today. Native markets count as crypto, and a HIP-3 market that has no category in the list, including one that is no longer listed, counts as Other.",
  },
];

/** The questions of the page; those about the share over time only when the back serves it. */
export function hip3Faq(withShare: boolean): FaqEntry[] {
  if (!withShare) return [...HIP3_FAQ];
  const after = HIP3_FAQ.findIndex((entry) => entry.q === "How is the volume history built?") + 1;
  return [...HIP3_FAQ.slice(0, after), ...SHARE_FAQ, ...HIP3_FAQ.slice(after)];
}
