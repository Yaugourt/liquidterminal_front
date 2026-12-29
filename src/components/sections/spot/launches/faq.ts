import type { FaqEntry } from "@/components/socle/Faq";

/**
 * The questions of the Launches tab. The answers that state the rule of the slots (31 hours, a start price twice the
 * last sale, a floor of 500 HYPE) are given while the rule holds; while the open slot lasts something else, they say so
 * instead.
 */
export function launchesFaq(ruleHolds: boolean): FaqEntry[] {
  const rule: FaqEntry[] = ruleHolds
    ? [
        {
          q: "How is the price of a launch set?",
          a: "A token's deployment is bought at a Dutch auction in slots of 31 hours. The price falls in a straight line from the slot's start price to a floor of 500 HYPE, and the first deployer who accepts it pays it. The page gives the price Hyperliquid gave when it was read, not a live price.",
        },
        {
          q: "What is the start price of a slot?",
          a: "Twice the price of the previous slot when that one sold, else 500 HYPE. The start of the open slot is read from Hyperliquid. The start of the next one is expected: the rule applied to the sales, not an announced price. The start prices of past slots are computed the same way.",
        },
        {
          q: "Why does the price not fall in some slots?",
          a: "A slot starts at the floor when the slot before it did not sell. Its price then stays at the floor until the slot ends.",
        },
        {
          q: "What does Off the rule mean?",
          a: "The price paid is more than 2% and more than 1 HYPE away from what the rule gives at that instant of the slot, or the slot already had a sale. The page marks these sales and computes no start price for them. It gives no reason.",
        },
      ]
    : [
        {
          q: "How is the price of a launch set?",
          a: "A token's deployment is bought at a Dutch auction in slots: the price falls over a slot until a deployer accepts it. The open slot does not last what it used to, so this page computes no past slot and states no rule about them.",
        },
      ];
  return [
    ...rule,
    {
      q: "What does the money pay for?",
      a: "The auction sells the right to deploy one token on Hyperliquid spot. After the sale its deployer sets the genesis (who receives what, and the maximum supply), registers a pair to trade it, and may link a contract on HyperEVM.",
    },
    {
      q: "Why two units?",
      a: "Deployments were paid in USDC at first and are paid in HYPE since. The page keeps the two apart: the amounts are never added and never converted into each other.",
    },
    {
      q: "Does a token bought at a high price trade more?",
      a: "The page counts, for each price band, how many of the tokens sold in it had volume on one of their pairs in the 24 hours before the read, out of how many sold. It is a count of what happened, not a cause. A band holds sales of different dates, and the page does not correct for the age of a token. Some bands are small: read the counts beside the share.",
    },
    {
      q: "What does Sold, no pair yet mean?",
      a: "The token was bought in the last 30 days and Hyperliquid lists no pair for it when read. It does not say the deployer is still at work: nothing in the data tells whether they will go on.",
    },
    {
      q: "Why does a sale show no token?",
      a: "A sale of the auction stays in the history, the slots and the totals even when no token of this page is tied to it.",
    },
    {
      q: "Where does the data come from?",
      a: "Hyperliquid for the state of the auction, the tokens and their pairs, and Liquid Terminal for the list of past sales and the latest deploy actions. Each panel names its source and the time of its read.",
    },
  ];
}
