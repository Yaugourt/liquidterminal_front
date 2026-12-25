import type { FaqEntry } from "@/components/socle/Faq";

/** The questions of the market page, folded at the foot. They explain how to read the figures, not how the service builds them (the Report's Method does that). */
export const MARKET_FAQ: readonly FaqEntry[] = [
  {
    q: "What are the mark price and the oracle price?",
    a: "The mark price is the price Hyperliquid uses to value positions and to trigger liquidations. The oracle price is the external reference it is kept close to. The gap between them, in basis points of the oracle (100 bp is 1%), says how far the market trades from its reference. The premium is Hyperliquid's own figure for the same gap, measured on the order book.",
  },
  {
    q: "What does funding a year mean, and who pays?",
    a: "Funding is paid every hour between the two sides of the market. When it is positive, longs pay shorts; when it is negative, shorts pay longs. The hourly rate is shown a year at a time (the hourly rate times the 8,760 hours of a year) so markets compare at a glance. It is not a return you can lock in: the rate changes every hour.",
  },
  {
    q: "What is the open interest cap of a HIP-3 market?",
    a: "A HIP-3 market cannot grow without limit: Hyperliquid caps the open interest of each one in dollars. The bar under Open interest shows the share of the cap in use. A market listed at its cap cannot take new risk until positions close, which is why it is tagged At cap. A native market has no cap in dollars.",
  },
  {
    q: "What does the cost of an order measure?",
    a: "The cost is what a market order of $10K, $100K or $1M pays to be filled, against the mid price, in basis points: the mean of a buy and a sell. It is read for the largest markets only; for any other market the figure is a dash and its tip says why.",
  },
  {
    q: "Why is a history short, or does its line have holes?",
    a: "The hourly histories start when the service began to store them, so a young one is shorter than the window you chose, and the legend says since when it is recorded. An hour the service did not store is a gap in the line, never a zero or a filled value.",
  },
  {
    q: "What is a TWAP order?",
    a: "A TWAP splits one large order into small slices sent at regular intervals over a set time, so it moves the price less than one big order would. The panel counts the orders that started in the last 24 hours, the ones running now and what each still has to execute.",
  },
  {
    q: "Why are there no top traders on a HIP-3 market?",
    a: "The top traders are the wallets of Hyperliquid's own leaderboard, and its positions cover the native markets only. On a HIP-3 market the panel is left out rather than shown empty.",
  },
];
