import type { FaqEntry } from "@/components/socle/Faq";

/**
 * The questions of the page of one HIP-3 DEX. The answers say how the page reads the DEX, so they say nothing a panel does
 * not do; what a dash means is in the Overview's FAQ and in the Report's method, not repeated here.
 */
export const HIP3_DEX_FAQ: readonly FaqEntry[] = [
  {
    q: "What is a DEX here?",
    a: "A set of perpetual markets run by a builder on Hyperliquid, with its own order books, margin and settings. The page of a DEX holds what is specific to it; the totals of all the DEXs are in the tabs of the section.",
  },
  {
    q: "Where does the history come from?",
    a: "The service samples every DEX once an hour and keeps the 23:00 UTC sample as the figure of the day: the volume is the rolling 24 hours at that moment, the open interest is its value then. It records from the day it began to watch, so a DEX that stopped before that has no bar, and a window older than the table shows a gap, not a zero. The day in progress is the lighter bar and is left out of every figure.",
  },
  {
    q: "What do the caps mean?",
    a: "The builder caps the open interest of the whole DEX and of each market. The share used is the open interest over the cap. A market without a cap of its own is not ranked.",
  },
  {
    q: "What is the gap to the oracle?",
    a: "The oracle is the price the builder feeds; the mark price follows it with limits. The gap is how far the mark is from the oracle, in basis points. A halted market shows none: its mark no longer moves.",
  },
  {
    q: "Why does the page show no revenue for the builder?",
    a: "Fees paid are shown as HypeDexer reports them, but how they are split between the builder, the liquidity vault and the assistance fund is not confirmed.",
  },
  {
    q: "Why can a halted DEX still be opened?",
    a: "A halted DEX can start again. Its page keeps its settings, its roles, its markets and its registrations, and shows zero for what only a trading market has. The date it stopped is shown only when the service saw it stop.",
  },
  {
    q: "What is the window of the top traders?",
    a: "HypeDexer ranks the traders of a DEX over a rolling window it does not publish the length of, so the page never calls it all time. The null address is kept in the list as it is ranked, and is not a wallet.",
  },
  {
    q: "What does the list of changes record?",
    a: "What the service saw change on the DEX or on its markets: a listing, a halt, the fee scale, the growth mode, a role, a cap, a stake, a leverage. A time is the minute the service first saw the change, not when it happened, and a change that was already there when the journal began has no row.",
  },
  {
    q: "Where do the settings come from?",
    a: "Collateral, fee scale, growth mode, caps, roles and stake are read from Hyperliquid itself. Fees and trades come from HypeDexer, read a little later than the rest.",
  },
];
