import type { FaqEntry } from "@/components/socle/Faq";

/** The questions of the Order flow tab, folded at the foot of the page. Every rule stated here is the rule the page computes with. */
export const ORDER_FLOW_FAQ: readonly FaqEntry[] = [
  {
    q: "What is a TWAP order?",
    a: "An order that is spread over time: the trader gives a size and a duration, and the exchange sends it in small slices instead of one block. The page shows the perpetual ones. Status says how an order ended: finished when it ran to its end, stopped when the trader cancelled it, error when the exchange refused it, running while it is still sending slices.",
  },
  {
    q: "Why is the executed amount of a running order marked est.?",
    a: "Until the page's source counts a running order from its live book, the executed amount is an estimate: the order's size at the market's mid price, times the share of its time that has elapsed. The row says est. and the tip says how it is worked out. An order counted from its start has no tag; a live count that does not cover the whole order says live, partial. The left to execute is the order's size minus what is executed, so it is an estimate in the same rows.",
  },
  {
    q: "What is a large trade, and since when are the trades held?",
    a: "A trade whose size, in dollars, is at or above a floor you choose: 100,000, 500,000 or 1,000,000. We keep the large trades from the moment our service started reading them, so right after a start the page holds only a few minutes of a 24 hour window. Every count and sum of large trades is of the trades held, never of the whole window, and the label says since when (for example since 11:02 UTC). It says whole 24h only when the trades are held for the whole window.",
  },
  {
    q: "Who is the taker, and why can it be empty?",
    a: "The taker is the side that took liquidity from the book: a taker buy lifts an offer, a taker sell hits a bid. The exchange flags the taker on the fill when it can; otherwise we take the fill that paid the higher fee rate, which the tip says. When neither tells, the cell is empty, and the trade is in neither the buys nor the sells. We never guess a side. A trade that is a liquidation is counted in the liquidations and not in the buys or the sells, so the three groups never overlap.",
  },
  {
    q: "Why can the Liquidation tag be missing?",
    a: "The tag marks a trade the exchange flags as a liquidation. When the exchange does not say, the marker is unknown, not no: the cell is empty and the figures say how many trades are not known.",
  },
  {
    q: "Are buys good and sells bad?",
    a: "No. A buy and a sell are two sides of the market, drawn with two neutral tones. Green and red are kept for a result, such as a daily gain or loss.",
  },
  {
    q: "What are the closed trades?",
    a: "Round trips traders closed (a position taken and closed), counted by the data provider over 24 hours and over all time, whatever their size. The result is the net of the closed trades before fees, which are given beside it. They are not the large trades above: this is the whole market.",
  },
  {
    q: "Why is the daily result empty?",
    a: "The realized result by day is read only when it is switched on in our service, because it is heavy to compute. While it is off, the panel says so and shows nothing else: it is a setting, not a failure, and there is nothing to retry.",
  },
  {
    q: "Why is an address a link, and why can a cell be empty?",
    a: "An address opens in the wallet tracker, which shows any wallet. A cell is empty when the figure does not exist, for example the taker of a trade that does not say, or the executed amount of a spot order, which has no mid price; it is never filled with a zero.",
  },
];
