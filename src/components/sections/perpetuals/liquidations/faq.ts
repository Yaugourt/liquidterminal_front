import type { FaqEntry } from "@/components/socle/Faq";

/** The questions of the Liquidations tab, folded at the foot of the page. Every rule stated here is the rule the page computes with. */
export const LIQUIDATIONS_FAQ: readonly FaqEntry[] = [
  {
    q: "What counts as a liquidation event?",
    a: "One wallet closed by Hyperliquid in one transaction, on one market. A liquidation that the exchange fills in several pieces is one event, and a wallet liquidated on several markets in the same transaction is one event on each.",
  },
  {
    q: "Why are some events marked No side?",
    a: "A few rows of our table carry an amount and no direction, such as spot backstop liquidations. They are in the totals and in neither the longs nor the shorts, and they are shown as their own line, never split between the two.",
  },
  {
    q: "How is the average size computed?",
    a: "The amount divided by the number of events, the events without a side included. The average long and the average short divide the amount of that side by the count of that side, so they do not average to the first.",
  },
  {
    q: "Why do the bars not add up to the headline?",
    a: "The bars draw longs and shorts only, so the events without a side are not drawn. The first bar is cut by the start of the window and the last one is still running: they are drawn lighter and are not ranked among the busiest periods.",
  },
  {
    q: "Why does a longer window have fewer panels?",
    a: "The market table, the size classes and the busiest minutes are built for the 1 hour and 24 hour windows first. When a window is not read in full, its panel says so and the Report leaves its chapter out; a figure is never replaced by an estimate.",
  },
  {
    q: "What is the amount over open interest?",
    a: "The amount liquidated on a market in the window divided by the open interest of that market at the last market read. It shows a dash for a market with no open interest.",
  },
  {
    q: "What is a busy minute?",
    a: "A fixed UTC minute of the stored events that liquidated at least the floor named in the panel. It is not the sliding 60 seconds of the liquidation alert, so the list does not depend on when the page was opened.",
  },
  {
    q: "What happens to a liquidation stored with a wrong date?",
    a: "Some older rows were stored with their time and mark price multiplied by a whole number, which dated them years ahead. The server repairs them once at start, from the original time the feed sent or the day the row arrived. A row it cannot repair with certainty is left out of every figure and counted under the headline; the line goes away when there is none.",
  },
  {
    q: "Where does the data come from?",
    a: "Liquid Terminal, from its own table of liquidations; the open interest behind the amount over open interest comes from Hyperliquid. Each panel names its source and the time of its read.",
  },
];
