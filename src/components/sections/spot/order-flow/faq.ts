import type { FaqEntry } from "@/components/socle/Faq";

/** The questions of the Order flow tab of Spot. */
export const ORDER_FLOW_FAQ: readonly FaqEntry[] = [
  {
    q: "What is a TWAP order?",
    a: "One order cut into smaller ones, sent at regular intervals over a length the trader chooses. Hyperliquid runs it: the trader sets the size, the side and the length.",
  },
  {
    q: "Why is the amount left an estimate?",
    a: "No executed amount is reported for an order that is still running. A TWAP order spreads its size evenly over its length, so the page takes the share of the length still to run, times the size, at the price of the pair when it was read. An order that fills faster or slower than that, or that was made to randomize its slices, can be ahead of or behind the figure. An order whose end has passed leaves the list.",
  },
  {
    q: "Why are buys and sells never netted?",
    a: "A buy order on one pair and a sell order on another do not cancel each other, and even on one pair the two can run at different times. The page shows the two side by side and takes nothing from one for the other.",
  },
  {
    q: "What does Of 24h volume mean?",
    a: "The dollars ordered by the running orders on a pair, buys and sells both, over what that pair traded in the last 24 hours. It can be far over 100%: an order spread over days on a pair that trades little weighs many times its daily volume.",
  },
  {
    q: "What does In error mean?",
    a: "The order stopped on an error before its end. The reason is written as the data source gives it. What it had executed before is kept.",
  },
  {
    q: "What are the large trades and the latest trades?",
    a: "Large trades are single fills of $10,000, $50,000 or $100,000 and more, seen in the last 24 hours by the service that listens to them. A market order filled by several makers is several fills. Latest trades are the last few of the pairs that trade the most: each pair covers its own span, so no total is made of them.",
  },
  {
    q: "Where does the data come from?",
    a: "Hyperliquid for the pairs, their prices and volumes. HypeDexer for the TWAP orders and the trades. Each panel names its source and the time of its read.",
  },
];
