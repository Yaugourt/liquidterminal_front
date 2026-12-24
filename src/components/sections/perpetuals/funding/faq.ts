import type { FaqEntry } from "@/components/socle/Faq";

/** The questions of the Funding tab, folded at the foot of the page. Every rule stated here is the rule the page computes with. */
export const FUNDING_FAQ: readonly FaqEntry[] = [
  {
    q: "What is funding?",
    a: "A payment between the two sides of a perpetual market. When the rate is positive, longs pay shorts; when it is negative, shorts pay longs. Hyperliquid pays it every hour, on the hour, and the rate is the same whatever the size of the position.",
  },
  {
    q: "How is a rate shown per year?",
    a: "The hourly rate times 24 times 365. A rate of 0.00125% an hour is +11.0% a year, the rate many markets sit at. The year figure is a way to compare, not a promise: the rate is set again every hour.",
  },
  {
    q: "Why is the headline sometimes a median?",
    a: "The average is weighted by open interest, so one large market can turn it. When removing the market that moves it most flips its sign or moves it by more than half, the median leads and the average is the second figure, with the market named. Native and HIP-3 are told with the same statistic.",
  },
  {
    q: "What is paid per day?",
    a: "The hourly rate times the open interest at the mark price times 24, added over the markets, split by the sign of the rate. It is what one side would pay the other in a day if the rates and positions stayed as they are. It is approximate: it is not a payment that was made, not the cost of one trader, and Hyperliquid settles on the oracle price while the open interest here is valued at the mark.",
  },
  {
    q: "Why do the lists need $1M of open interest?",
    a: "A market with almost no position can show any rate. The highest and lowest rates, the segment extremes and the pairs above the floor only count markets at or above the floor named in the panel. The weighted figures of the headline count every market, each by its open interest.",
  },
  {
    q: "What is the same asset on several DEXs?",
    a: "Two listings with the same name after the DEX prefix and mark prices within the tolerance the panel names. The gap is the higher rate minus the lower rate, in points of annual funding. It cannot be traded for more than the open interest of the thinner side, which is shown.",
  },
  {
    q: "Why do some markets have no average?",
    a: "The averages and the sign changes come from our own hourly table of rates, which does not reach every market yet. A figure needs at least 80% of the hours of its window, and below that it is shown as a dash, never shown as zero. A market with no figure in any window is not listed.",
  },
  {
    q: "What are the hourly rates behind the history made of?",
    a: "Paid rates are the ones Hyperliquid applied. Until they are stored, an hour uses the rate sampled at the end of that hour, which is the rate the next payment applies. The panel says which it is: paid, sampled, or both.",
  },
  {
    q: "Where does the data come from?",
    a: "Hyperliquid, for the rates, open interest and prices of every market, native and HIP-3, and Liquid Terminal, for the hourly history. Each panel names its source and the time of its read.",
  },
];
