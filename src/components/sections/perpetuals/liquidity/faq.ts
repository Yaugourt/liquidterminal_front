import type { FaqEntry } from "@/components/socle/Faq";

/** The questions of the Liquidity tab, folded at the foot of the page. Every rule stated here is the rule the page computes with. */
export const LIQUIDITY_FAQ: readonly FaqEntry[] = [
  {
    q: "What do spread, depth and cost measure?",
    a: "The spread is the gap between the best bid and the best ask, in basis points of the mid price (100 bp is 1%). The depth is the dollars resting in the book within 10, 50 or 100 basis points of the mid, on both sides. The cost is what a market order of $10K, $100K or $1M pays to be filled, against the mid, in basis points: the mean of a buy and a sell.",
  },
  {
    q: "Why is a depth written with a ≥ or as a range?",
    a: "Hyperliquid answers 20 price levels a side, which reach only a few basis points on a busy market. To see farther we also read books whose levels are buckets of a price range. A bucket counted whole only when all of it is inside the band gives a lower bound, written ≥. The most the side can hold is that plus the buckets that straddle the edge. Where the two differ widely, the table writes both ends. An exact book gives one figure with no sign.",
  },
  {
    q: "What is the imbalance?",
    a: "Bid depth minus ask depth, over their sum, within the band you chose. +11% means more rests on the bid side. It says which side is thicker, not where the price goes.",
  },
  {
    q: "Why is the order cost a dash for most markets?",
    a: "The cost comes from the data provider's order book recordings and is read for a few of the largest markets only. For any other market the cell is a dash and its tip says why. The panels that rank or sum costs say how many markets are priced, and a column no listed market has a cost for is left out.",
  },
  {
    q: "Why do some markets have no row, and how often are books read?",
    a: "A row exists once a market's books have been read. The 48 largest markets by open interest are read every 5 minutes and every other market once an hour, so right after a start some markets have no row yet: the panels say how many markets have one. A market whose last read is older than two periods is marked stale. A book that is empty, one-sided or crossed gives no spread and no depth, never a zero.",
  },
  {
    q: "Why is the history short or empty?",
    a: "No provider keeps the books of the past, so we store them ourselves, hour by hour, from the day this page went live. Until a market has six hours stored, the history is one line that says so. An hour with no figure is a gap in the line, never a zero, and the legend counts the hours missing. A depth stored in the history is a lower bound where a book is aggregated, as on the live rows.",
  },
  {
    q: "What is the Book now figure of the history?",
    a: "The market's current read from the table below, with its own read time. It is a different reading from the hourly series, so it is not a point of the line.",
  },
];

/** Asked only when the panel has figures. */
export const STOP_BOOK_FAQ: FaqEntry = {
  q: "What is a stop order, and what do the bars leave out?",
  a: "A stop order waits until the price reaches its trigger, then sells or buys. The bars add up the stops placed in the last 7 days and not yet triggered, by the price of their trigger, in bands of 1% around the price at the read, in dollars (size at the trigger price). Take profit orders are left out. A stop that closes a whole position gives no size, so it is counted apart and drawn nowhere. The books are read every 6 hours and can have changed since. The orders come from HypeDexer, a data indexer.",
};
