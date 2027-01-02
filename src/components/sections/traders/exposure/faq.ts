import type { FaqEntry } from "@/components/socle/Faq";

/** The questions of the Traders Exposure: what is read, whose positions, and how far a liquidation price can be trusted. */
export const EXPOSURE_FAQ: readonly FaqEntry[] = [
  {
    q: "Whose positions are these?",
    a: "The wallets of the positioning cohort: the first 50 addresses by 24 hour volume, then the best 24 hour results, up to 80. They are top traders, not the market and not \"smart money\". A wallet with no volume on native markets over the 24 hours is left out. The cohort is picked again at every reading, once a minute, so a position can leave the page because its wallet left the lists.",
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
    a: "Native perpetual markets only. Hyperliquid gives the state of an account one perp DEX at a time, and this page reads the native one: a wallet here can also hold HIP-3 positions, and no figure includes them.",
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
    a: "No. The group is picked again at every reading, and the history keeps one reading an hour, so a rise can be a wallet that joined, not one that added. The legend counts how many entered over the window. The number of wallets read also changes from hour to hour: an hour with fewer wallets can look like a cut, so the tip gives it.",
  },
  {
    q: "What does the liquidation curve assume?",
    a: "That one market moves at a time. The liquidation price Hyperliquid gives a position is the price of its own market at which it would be liquidated, the rest of the account unchanged. The curve adds up the value of the positions whose price is within each move, with no margin added and nothing closed. It is not what a fall of the whole market would liquidate: with cross margin, the losses of a wallet's other positions use the same margin, so its positions would be liquidated at smaller moves than drawn. That amount is not estimated here, because the copy of the positions this page reads does not hold the margin of each wallet.",
  },
  {
    q: "What is the unrealized result by market?",
    a: "The sum of the results Hyperliquid gives for the open positions of a market, since each entry and before funding. What was already closed is not in it.",
  },
];
