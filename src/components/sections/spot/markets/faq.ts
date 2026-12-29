import type { FaqEntry } from "@/components/socle/Faq";

/**
 * The questions of the Spot Markets tab. The answers say how the page reads the market, so they say nothing a panel does
 * not do, and no count of pairs is written in them: those are on the panels.
 */
const SPOT_MARKETS_FAQ: readonly FaqEntry[] = [
  {
    q: "What does the page list?",
    a: "Every spot pair of Hyperliquid, with its 24 hour volume, price and change. The outcome markets (HIP-4) and the perpetual markets are not here. A pair with no trade in 24 hours is listed when idle pairs are shown.",
  },
  {
    q: "How is volume converted to dollars?",
    a: "Hyperliquid gives the volume of a pair in its quote token. It is multiplied by the price of that token against USDC, and by 1 for a USDC pair. The price of a pair stays in its quote token.",
  },
  {
    q: "What does the volume by pair show?",
    a: "The volume of each complete UTC day; the day in progress is not drawn. The pairs with a colour of their own are the largest over all the days held, on either range, and every other pair is in the grey part. The volume of a pair on a day is the base volume of its daily candle times its close, so it is close to the dollar volume but not equal to it.",
  },
  {
    q: "What is the spread of a pair?",
    a: "The distance between the best bid and the best ask of its order book, in basis points of the mid price. One basis point is one hundredth of a percent.",
  },
  {
    q: "What is the depth of a pair?",
    a: "The dollars resting on both sides of the book within the band named in the column head, around the mid price. It reads 0 when no order is that close. It is marked min when the levels read stop inside the band, so that more may rest there.",
  },
  {
    q: "What is the cost of an order?",
    a: "What an order of the size named in the column head would pay over the mid price if it took the book as it stands, fees not counted: the worse of a buy and a sell. When the levels read cannot fill it, the cell says so and gives no figure.",
  },
  {
    q: "Which books are read?",
    a: "Those of the most traded pairs, as many as the head of the panel says. A book is a picture of one moment: the panel gives the time of its reads, and a book can change between two of them.",
  },
  {
    q: "What is a bridged asset?",
    a: "A token deployed by the deployer of a known bridge. It is meant to follow an asset of another chain or market; this page does not check that a reserve covers it. A pair on such a token carries the bridge mark.",
  },
  {
    q: "How fresh are the figures?",
    a: "The page asks again every minute. The pair figures are those of the service's last read of Hyperliquid; the daily volumes and the books are renewed less often. Each panel carries the time of its read.",
  },
];

const HOURS_QUESTION: FaqEntry = {
  q: "When is an order cheapest?",
  a: "The service keeps one reading of the largest books each hour. The panel gives, for each UTC hour, the median over the recorded days of what one order of the size named would have paid over the mid price. A cheapest hour is named only when it stands out from the differences between days. It says what was, not what an order will cost tomorrow.",
};

const BREADTH_FAQ: FaqEntry = {
  q: "Is spot trading spread over more pairs than before?",
  a: "Breadth by day gives, for each complete UTC day held, how many pairs traded at least the floor written on the panel and what share of that day's volume its largest pairs made. Only the pairs listed today are held: a pair delisted since is missing from the past days, which can then count fewer pairs than traded. The volume of a pair on a day is an estimate, the base volume of its daily candle times its close.",
};

/** The questions of the page; the one about the breadth only when the answer carries it, the one on the hours once a pair has a curve. */
export function spotMarketsFaq({ breadth, hours }: { breadth: boolean; hours: boolean }): FaqEntry[] {
  const after = SPOT_MARKETS_FAQ.findIndex((entry) => entry.q === "What does the volume by pair show?") + 1;
  return [...SPOT_MARKETS_FAQ.slice(0, after), ...(breadth ? [BREADTH_FAQ] : []), ...SPOT_MARKETS_FAQ.slice(after), ...(hours ? [HOURS_QUESTION] : [])];
}
