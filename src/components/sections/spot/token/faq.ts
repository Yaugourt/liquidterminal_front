import type { FaqEntry } from "@/components/socle/Faq";

/** The questions of the page of one Spot token. The answers say how the page reads it; no figure is written in them. */
export const SPOT_TOKEN_FAQ: readonly FaqEntry[] = [
  {
    q: "Why is there a number after the name?",
    a: "Hyperliquid does not forbid two tokens with one name. The number is the token's index, the key of this page and of its address.",
  },
  {
    q: "Why is the market cap not shown?",
    a: "It is shown only when the supply can be checked: the token has a supply limit, is not a bridged asset, is not new, has a price against USDC, and a list of its holders was read in which the system address holds nothing the circulating supply still counts and no holder has more than half of the balances. Otherwise the first reason that holds is written under the dash.",
  },
  {
    q: "What are the spread, depth and cost?",
    a: "They are read from the order book of the pair every few minutes, not live, with the time of the read. The spread is between the best bid and ask; the depth is what rests close to the mid price; the cost is what a market order of the written size would lose against the mid, the worse of a buy and a sell. Only the books of the most traded pairs are read.",
  },
  {
    q: "What is the system address?",
    a: "The address a token crosses to HyperEVM through. A balance held there is kept for that crossing, it is not a person's, so the holders list marks it.",
  },
  {
    q: "Why is the difference between spot and perpetual missing?",
    a: "It is given only when both markets have a mid price, the perpetual is listed, and the two are close enough. Two assets can carry one name, so past the limit the two are not compared.",
  },
];
