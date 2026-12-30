import type { FaqEntry } from "@/components/socle/Faq";

/** The questions of the Traders Exposure: what is read, whose positions, and how far a liquidation price can be trusted. */
export const EXPOSURE_FAQ: readonly FaqEntry[] = [
  {
    q: "Whose positions are these?",
    a: "The wallets of the positioning cohort: the first 50 addresses by 24 hour volume, then the best 24 hour results, up to 80. They are top traders, not the market and not \"smart money\". The cohort is picked again at every reading, so a position can leave the page because its wallet left the lists.",
  },
  {
    q: "What does \"in profit since entry\" compare?",
    a: "The entry price Hyperliquid keeps for each open position with the mark price of the same reading, on the side of the position. Adding to a position moves its entry. Leverage, funding and what was already closed are not in it: a wallet can be in profit here and have lost over the week.",
  },
  {
    q: "Is \"paid or paying to hold\" the funding they paid?",
    a: "No. It is what the open positions would pay or receive in one hour if the current rate held: the value of each position times the hourly rate of its market. Longs pay shorts when the rate is above 0, and the other way round. The rate changes every hour and positions close, so it says nothing of what was paid before or will be paid later.",
  },
  {
    q: "Which markets are counted?",
    a: "Native perpetual markets only. The account state Hyperliquid gives carries no HIP-3 market, so no figure here includes one.",
  },
  {
    q: "Where does the liquidation price come from?",
    a: "It is the price Hyperliquid gives with each position. When Hyperliquid gives none, the cell shows a dash and the position is counted apart: a missing price is never read as zero.",
  },
  {
    q: "Why is a distance above 100% not drawn as a number?",
    a: "With cross margin the liquidation price depends on the whole account, not on the position alone: a small short can show a price several times the market. Distances above 100% are counted apart as indicative and left out of the buckets.",
  },
  {
    q: "How is the distance computed?",
    a: "From the mark price of the same reading (the position's value over its size) to the liquidation price, on the side the position loses on, as a share of the mark. It moves with every price tick; the read time is on each panel.",
  },
  {
    q: "Why do two panels have different read times?",
    a: "The positions are read once a minute by the positioning loop. The liquidated wallets of the last 24 hours come from our own liquidation table, counted separately, and say their own time.",
  },
  {
    q: "Does this say where the market is going?",
    a: "No. It describes what a group of large wallets holds at one moment. It is not a signal and gives no direction for the market.",
  },
  {
    q: "Does the history follow the same wallets?",
    a: "No. The group is picked again every hour from the 24 hour lists, so a rise can be a wallet that joined, not one that added. The legend counts how many entered over the window.",
  },
  {
    q: "What does the liquidation curve assume?",
    a: "That every market moves against the positions by the same share at once, and that no wallet adds margin or closes. It adds up the value of the positions whose liquidation price is within that move. Real liquidations come one market at a time: it measures how far the prices stand, not what will happen.",
  },
  {
    q: "What is the unrealized result by market?",
    a: "The sum of the results Hyperliquid gives for the open positions of a market, since each entry and before funding. What was already closed is not in it.",
  },
];
