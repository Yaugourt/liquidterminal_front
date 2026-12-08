import type { FaqEntry } from "@/components/socle/Faq";

/** The questions of the Open interest tab, folded at the foot of the page. Every rule stated here is the rule the page computes with. */
export const OI_FAQ: readonly FaqEntry[] = [
  {
    q: "What is open interest?",
    a: "The size of the positions that are open on a market, in dollars at the mark price. Every open long has an open short against it, so each position is counted once. Open interest says how much money is committed to a market, which volume does not: volume counts what traded, open interest what is still held.",
  },
  {
    q: "Why does the history cover fewer markets than the table?",
    a: "The figures that need a past (the changes, the moves, the history line) are read from an hourly table that holds the largest markets only, only the largest ones. Every other figure, such as the totals, the shares, the concentration and the caps, covers all of them. A market with no hourly history has an empty cell, never a zero, and the history line says how many markets it sums.",
  },
  {
    q: "Is the history line the total open interest?",
    a: "Only when it sums every market that has an open interest. Otherwise it is the sum of the markets that have an hourly history, and the panel says how many that is. It is not rescaled to the total.",
  },
  {
    q: "What is volume over open interest?",
    a: "The 24 hour volume divided by the open interest: how many times the open positions trade in a day. For a group of markets it is the sum of the volumes over the sum of the open interest, never an average of the ratios.",
  },
  {
    q: "What is an open interest cap?",
    a: "A ceiling on the open interest of a market. A HIP-3 market has a cap in dollars, so the page shows how much of it is used. Hyperliquid publishes no cap in dollars for a native market, only the list of those that sit at their cap, so a native market shows \"At cap\" or nothing.",
  },
  {
    q: "Why are the DEX caps not shown?",
    a: "The cap of a whole DEX is not read yet, so its panel says so instead of showing a figure.",
  },
  {
    q: "Where does the data come from?",
    a: "The live figures come from Hyperliquid's market contexts, every market of every DEX, and the history from our own hourly table, with the markets named from Hyperliquid. Each panel names its source and the time it was read.",
  },
];
