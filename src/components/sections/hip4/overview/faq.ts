import type { FaqEntry } from "@/components/socle/Faq";

/**
 * The questions of the HIP-4 Overview. The answers say how the page reads the markets, so they say nothing a panel does
 * not do. What an en dash means is in the Report's method, not repeated here. The vocabulary is the section's: the page
 * says what a market trades, never what will happen.
 */
export const HIP4_FAQ: readonly FaqEntry[] = [
  {
    q: "What is HIP-4?",
    a: "HIP-4 is Hyperliquid's outcome markets. A market is about something that gets settled later; each outcome has a Yes side and a No side, and both trade as contracts. A question groups several outcomes under one title, an isolated outcome stands alone.",
  },
  {
    q: "What does the page count as a market?",
    a: "A question, or an isolated outcome that no question lists. The outcomes that belong to a question are part of that question: they are counted in its outcomes, never again as markets.",
  },
  {
    q: "Are contracts dollars?",
    a: "No. A contract is one share of an outcome, and the volume is counted in contracts. Collateral is the amount in USDC that backs the tokens in circulation. Contracts and collateral are two measures and never share a cell.",
  },
  {
    q: "How is the collateral worked out?",
    a: "Hyperliquid does not publish it, so Liquid Terminal works it out from the tokens in circulation. For an isolated outcome it is the supply of one side. For a question it is the supply of the No sides plus the gap between Yes and No, which is the same on every outcome of the question.",
  },
  {
    q: "What does Closes mean?",
    a: "The time the market's description gives: its time, scheduled start, scheduled decision, expiry or decision deadline. The tip of a cell says which one. For a match it is the scheduled start, not the end of trading. A market whose description gives none shows an en dash.",
  },
  {
    q: "Why do the closing counts not add up?",
    a: "The windows are cumulative: the markets closing within 1 hour are also in the 24 hour count, and both are in the 7 day count. Markets closing within 7 days, later, with no closing time, and awaiting settlement together make every open market once.",
  },
  {
    q: "What is awaiting settlement?",
    a: "A market whose closing time has passed and that Hyperliquid still lists, because its result is not in yet. Closing and settling are two moments: a market can wait for its result for a while.",
  },
  {
    q: "Who is a deployer?",
    a: "The party that created a market and settles it. Registered deployers have a short name. protocol stands for the recurring markets Hyperliquid runs itself, and a name the registry does not list is marked as such. The fee scale is a setting of each outcome that decides the part of the fee the deployer receives; an outcome without one shows an en dash.",
  },
  {
    q: "Why does a market show a number instead of a title?",
    a: "Titles come from a registry of templates that the service reads once an hour. While it has no copy, a market is named Question or Outcome and its number; the figures are the same.",
  },
  {
    q: "Why is there no price?",
    a: "The service keeps no copy of the order books, so the page gives no price and no implied probability. Markets are ranked by contracts or by collateral, never by title or by editorial choice.",
  },
  {
    q: "How fresh are the figures?",
    a: "The service renews its list of markets once a minute and the page asks again every minute. Every figure is the one of its last read, dated in the foot of its panel, and nothing on the page runs a clock of its own.",
  },
];

const PRICE_QUESTION = "Why is there no price?";

const WITH_ODDS: readonly FaqEntry[] = [
  {
    q: "What are the odds in \"Whose odds moved\"?",
    a: "The mid price of an outcome's Yes side, or of the side named, between 0 and 100%. The service records it once an hour. It is what the book quoted at that moment, not a result and not advice. An empty book has no mid and its hour is left empty.",
  },
  {
    q: PRICE_QUESTION,
    a: "The lists and rankings of markets carry no price: they are ranked by contracts or by collateral. Prices appear only where the odds that moved are drawn, from the hourly record.",
  },
];

/** The answers on prices change once the panel of the odds has lines to draw. */
export const hip4Faq = (withOdds: boolean): readonly FaqEntry[] => (withOdds ? HIP4_FAQ.flatMap((entry) => (entry.q === PRICE_QUESTION ? WITH_ODDS : [entry])) : HIP4_FAQ);
