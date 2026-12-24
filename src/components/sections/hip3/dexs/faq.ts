import type { FaqEntry } from "@/components/socle/Faq";

/**
 * The questions of the HIP-3 DEXs tab. The answers say how the tab reads the registry, so they say nothing a panel does
 * not do; what a dash means is in the Overview's FAQ and in the Report's method, not repeated here.
 */
export const HIP3_DEXS_FAQ: readonly FaqEntry[] = [
  {
    q: "What is a deployer?",
    a: "The address of the builder that opened the DEX. It delegates 500K HYPE, buys the market slots in the deploy auction and sets the caps, the fee scale and the oracle. It can hand each of these tasks to a sub-deployer address.",
  },
  {
    q: "Why are the halted DEXs hidden?",
    a: "A DEX is halted when none of its markets can be traded. Its volume and open interest are 0, so it would sink to the bottom of every sort. The switch above the table brings them back; their settings, stake and address are read all the same.",
  },
  {
    q: "What is the cap used?",
    a: "The open interest of the DEX over its total open interest cap, set by the builder. The cap of a single market is separate: the tip of a row names the market that has used most of its own cap.",
  },
  {
    q: "What are growth mode and the fee scale?",
    a: "Growth mode cuts the fees of a market by at least 90% while the builder develops it. The fee scale is the builder's fee setting for a market; the table shows the lowest and highest scale among the DEX's listed markets. The tab shows no revenue of a builder.",
  },
  {
    q: "Why do some DEXs have almost no stake?",
    a: "The tab shows the HYPE delegated by the deployer address at the read, nothing more. A DEX that no longer trades can keep an address with almost none. What a halted DEX is required to keep staked is not documented.",
  },
  {
    q: "Where do the dates come from?",
    a: "Since is the date of the first market registered on the DEX, from the service's own record of market registrations. Hyperliquid does not give the date a DEX was opened.",
  },
  {
    q: "Where do the settings come from?",
    a: "Collateral, fee scale, growth mode, caps, addresses and stake are read from Hyperliquid itself. Volume and open interest are the sum of the live markets of each DEX.",
  },
];
