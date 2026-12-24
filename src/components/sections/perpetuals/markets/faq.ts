import type { FaqEntry } from "@/components/socle/Faq";

/** The questions of the Markets tab, folded at the foot of the page. Every rule stated here is the rule the page computes with. */
export const MARKETS_FAQ: readonly FaqEntry[] = [
  {
    q: "What counts as a perpetual here?",
    a: "Every perpetual market on Hyperliquid that can be traded: native markets listed by Hyperliquid and HIP-3 markets opened by builders. Halted and delisted markets are not listed and are left out of every total.",
  },
  {
    q: "What does Cap used mean?",
    a: "For a HIP-3 market, its open interest divided by the open interest cap in dollars that its DEX sets. Hyperliquid does not publish the cap of a native market: the table only says At cap when Hyperliquid lists the market at its cap.",
  },
  {
    q: "What is max leverage?",
    a: "The highest leverage Hyperliquid allows on the market. Large positions can be held at a lower leverage: the tiers are on each market page.",
  },
  {
    q: "How are funding and premium shown?",
    a: "Funding is the hourly rate times 8,760 hours, as an annual percentage. Premium is in basis points.",
  },
  {
    q: "Where does the data come from?",
    a: "Hyperliquid. Each panel names its source and the time of its read.",
  },
];
