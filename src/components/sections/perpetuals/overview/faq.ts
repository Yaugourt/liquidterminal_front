import type { FaqEntry } from "@/components/socle/Faq";

/** The questions of the Overview, folded at the foot of the page. Every rule stated here is the rule the page computes with. */
export const OVERVIEW_FAQ: readonly FaqEntry[] = [
  {
    q: "What counts as a perpetual here?",
    a: "Every perpetual market on Hyperliquid that can be traded: native markets listed by Hyperliquid and HIP-3 markets opened by builders. Delisted and halted markets are left out of every total.",
  },
  {
    q: "How is the 24-hour volume counted?",
    a: "It is the sum of each market's 24-hour volume, counted once per trade.",
  },
  {
    q: "How is open interest valued?",
    a: "Open interest in base units times the mark price, for native and HIP-3 markets alike.",
  },
  {
    q: "Why is funding headlined by the median?",
    a: "A single market can move the average on its own. When removing one market flips the sign of the average or moves it by more than half, the weighted median is the headline and the average is shown with and without that market.",
  },
  {
    q: "Where does the data come from?",
    a: "Hyperliquid, HypeDexer and the Liquid Terminal liquidations database. Each panel names its source and the time of its read.",
  },
];
